#!/usr/bin/env python3
"""Code-synthesised healing ambient score + SFX + narration bus for the O Relax promo.

Reads build/timeline.json (written by tools/dump_timeline.ts) and writes, at 48 kHz:

  build/bgm.wav     90 BPM serene O Relax ambient bed:
                    - warm low-pass filtered breathing pad
                    - delicate sparse felt-piano upper-register notes (no harsh FM pluck!)
                    - gentle warm sub-bass foundation
                    - subtle stereo synthesized ocean/breeze pink-noise ambience (~-39 dBFS)
  build/sfx.wav     felt-piano chord transitions (scene cuts, per-partial tau decay),
                    warm celesta/marimba chime (bullets, 定时), soft pop (mixer tracks),
                    warm breathing swell (ending)
  build/vo_bus.wav  narration lines placed sample-accurately, normalized on active speech

No third-party samples, pure deterministic NumPy DSP (fixed seeds, zero scipy).
tools/mix.sh then conditions the voice, ducks ONLY bgm (never sfx) under speech,
and applies true two-pass linear loudnorm.
"""
import json
import math
import pathlib
import wave

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[1]
BUILD = ROOT / "build"

# ------------------------------------------------------------------ Audio Recipe Constants
SR = 48000
DEFAULT_BPM = 90.0
RNG_SEED = 20270102
AMBIENCE_SEED = 20270103

# Mixing & loudness targets (pre-mix stems)
BGM_MUSIC_RMS_DB = -26.0       # musical bed (pad + sparse felt + sub-bass)
BGM_PEAK_CEIL_DB = -8.0
SFX_PEAK_CEIL_DB = -10.5       # keeps SFX peaks clean so two-pass loudnorm stays linear
AMBIENCE_LEVEL_DB = -38.5      # subtle stereo ocean/breeze bed (-38 to -40 dBFS)
AMBIENCE_HPF_HZ = 180.0
AMBIENCE_LPF_HZ = 1100.0
AMBIENCE_WAVE_HZ_L = 0.115     # slow ocean-wave breathing LFO (left)
AMBIENCE_WAVE_HZ_R = 0.135     # slightly offset slow LFO (right)

PAD_LPF_HZ = 1050.0            # warm analog rolloff, stays below vocal presence band
FELT_ECHO_LPF_HZ = 1350.0      # dark cozy room echo for sparse felt notes
FELT_HAMMER_LPF_HZ = 360.0     # soft muted felt thump, zero click

VO_ACTIVE_THRESH_DB = -42.0    # active speech frame gate for per-line RMS normalization
VO_TARGET_RMS_DB = -16.5
VO_PEAK_CEIL_DB = -3.0

# Section energy shading
PAD_GAIN_BY_SECTION = {
    "title": 0.90,
    "original": 0.84,
    "clipA": 0.80,
    "changes": 0.82,
    "clipB": 0.76,
    "clipC": 0.80,
    "ending": 0.96,
}
FELT_MOTIF_SECTIONS = {"title": False, "original": True, "clipA": True, "changes": True, "clipB": False, "clipC": True, "ending": True}
BASS_SECTIONS = {"title": False, "original": True, "clipA": True, "changes": True, "clipB": True, "clipC": True, "ending": True}

# Felt-piano partials: (harmonic multiple, relative amplitude, decay tau in seconds)
# Upper harmonics decay 4-17x faster than fundamental -> >90% energy warm below 1 kHz.
FELT_PARTIALS = (
    (1.0, 1.00, 1.60),
    (2.0, 0.22, 0.38),
    (3.0, 0.055, 0.16),
    (4.0, 0.016, 0.08),
)

# Harmony: Am9 / Fmaj7 / Cmaj7 / G6 -> resolving to Cmaj9 on ending
CHORDS = [
    {"root": 55.00, "pad": [110.00, 164.81, 220.00, 261.63, 329.63], "motif": [392.00, 493.88, 523.25, 659.25]},
    {"root": 43.65, "pad": [87.31, 130.81, 174.61, 220.00, 261.63],  "motif": [329.63, 440.00, 523.25, 659.25]},
    {"root": 65.41, "pad": [130.81, 196.00, 246.94, 261.63, 329.63], "motif": [392.00, 493.88, 587.33, 659.25]},
    {"root": 49.00, "pad": [98.00, 146.83, 196.00, 246.94, 329.63],  "motif": [329.63, 392.00, 440.00, 587.33]},
]
ENDING_CHORD = {
    "root": 65.41,
    "pad": [130.81, 196.00, 246.94, 261.63, 329.63],
    "motif": [392.00, 523.25, 587.33, 659.25],
}

# Sparse felt-piano motif placements within a 4-beat bar: (beat_offset, note_idx, gain_scale, pan)
SPARSE_MOTIF_EVENTS = [
    (0.0, 0, 0.90, -0.28),
    (2.5, 2, 0.72,  0.30),
    (3.5, 1, 0.55, -0.15),
]
SPARSE_MOTIF_ALT = [
    (0.0, 1, 0.85,  0.25),
    (2.0, 3, 0.62, -0.28),
]

# Felt-piano chord cycle for scene cuts (warm midrange voicings, resolving to lush Cmaj9 into ending)
FELT_CHORDS = [
    [220.00, 261.63, 329.63, 392.00, 493.88],          # Am9   (-> original)
    [261.63, 329.63, 392.00, 493.88, 587.33],          # Cmaj9 (-> clipA)
    [174.61, 220.00, 261.63, 329.63, 440.00],          # Fmaj7 (-> changes)
    [196.00, 246.94, 293.66, 329.63, 440.00],          # G6    (-> clipB)
    [220.00, 261.63, 329.63, 392.00, 523.25],          # Am7   (-> clipC)
    [130.81, 196.00, 261.63, 329.63, 493.88, 587.33],  # Cmaj9 (-> ending, warm resolving)
]

# Warm celesta/marimba chime notes (pentatonic C major, warm mid-high register, never shrill)
CHIME_NOTES = [587.33, 659.25, 783.99, 659.25, 783.99, 880.00, 698.46, 783.99, 880.00]


# ------------------------------------------------------------------ DSP helpers
def t_axis(n: int) -> np.ndarray:
    return np.arange(n, dtype=np.float64) / SR


def rms(x: np.ndarray) -> float:
    return float(np.sqrt(np.mean(np.square(x)) + 1e-15))


def active_rms(x: np.ndarray, thresh_db: float = VO_ACTIVE_THRESH_DB) -> float:
    """RMS measured over active speech frames (> thresh_db) so leading/trailing silence doesn't skew gain."""
    win = int(0.02 * SR)
    n_frames = len(x) // win
    if n_frames == 0:
        return rms(x)
    frames = x[: n_frames * win].reshape(n_frames, win)
    f_rms = np.sqrt(np.mean(np.square(frames), axis=1) + 1e-15)
    active = f_rms[f_rms > db(thresh_db)]
    if len(active) == 0:
        return rms(x)
    return float(np.sqrt(np.mean(np.square(active))))


def db(x: float) -> float:
    return 10.0 ** (x / 20.0)


def pan(sig: np.ndarray, p: float) -> np.ndarray:
    """p in [-1, 1]; equal-power pan of a mono signal -> (2, n)."""
    a = (p + 1.0) * math.pi / 4.0
    return np.vstack([sig * math.cos(a), sig * math.sin(a)])


def add(buf: np.ndarray, sig: np.ndarray, at_sec: float) -> None:
    """Mix `sig` into `buf` at `at_sec`, safely slicing both left (i0 < 0) and right edges."""
    i0 = int(round(at_sec * SR))
    if sig.ndim == 1:
        sig = np.vstack([sig, sig])
    s0 = 0
    if i0 < 0:
        s0 = -i0
        i0 = 0
    if s0 >= sig.shape[1] or i0 >= buf.shape[1]:
        return
    take = min(buf.shape[1] - i0, sig.shape[1] - s0)
    if take > 0:
        buf[:, i0 : i0 + take] += sig[:, s0 : s0 + take]


def fade(n: int, a: float, r: float) -> np.ndarray:
    """Raised-cosine attack / release envelope over n samples (seconds a, r)."""
    e = np.ones(n, dtype=np.float64)
    if n <= 0:
        return e
    na = min(n, int(round(a * SR)))
    nr = min(n, int(round(r * SR)))
    if na > 1:
        e[:na] = 0.5 * (1.0 - np.cos(np.pi * np.linspace(0.0, 1.0, na)))
    if nr > 1:
        e[-nr:] *= 0.5 * (1.0 + np.cos(np.pi * np.linspace(0.0, 1.0, nr)))
    return e


def fft_butter(
    sig: np.ndarray,
    lp_hz: float | None = None,
    hp_hz: float | None = None,
    order: int = 2,
) -> np.ndarray:
    """Pure-NumPy zero-phase Butterworth filter via reflect-padded rfft/irfft."""
    was_1d = sig.ndim == 1
    x = sig[np.newaxis, :] if was_1d else sig
    n = x.shape[1]
    if n <= 2:
        return sig.copy()
    pad = min(n - 1, int(0.15 * SR))
    xp = np.pad(x, ((0, 0), (pad, pad)), mode="reflect")
    m = xp.shape[1]
    freqs = np.fft.rfftfreq(m, 1.0 / SR)
    H = np.ones_like(freqs, dtype=np.float64)
    if lp_hz is not None and lp_hz > 0:
        H /= np.sqrt(1.0 + (freqs / lp_hz) ** (2 * order))
    if hp_hz is not None and hp_hz > 0:
        H /= np.sqrt(1.0 + (hp_hz / np.maximum(freqs, 1e-9)) ** (2 * order))
        H[0] = 0.0
    Y = np.fft.rfft(xp, axis=1) * H[np.newaxis, :]
    y = np.fft.irfft(Y, n=m, axis=1)[:, pad : pad + n]
    return y[0] if was_1d else y


def shot_at(tl: dict, frame: float) -> str:
    for s in tl["shots"]:
        if s["start"] <= frame < s["start"] + s["dur"]:
            return s["id"]
    return tl["shots"][-1]["id"]


# ------------------------------------------------------------------ Voices & Instruments
def pad_note(freq: float, dur: float, detune: float = 0.14, phase: float = 0.0) -> np.ndarray:
    """Warm detuned ambient pad voice with slow breathing LFO."""
    n = int(round(dur * SR))
    t = t_axis(n)
    s = np.zeros(n, dtype=np.float64)
    # Warm fundamental-heavy spectrum; upper harmonics stay very soft
    for mult, amp in ((1.0, 1.0), (2.0, 0.18), (3.0, 0.035)):
        s += amp * np.sin(2.0 * np.pi * freq * mult * t + phase)
        s += amp * 0.55 * np.sin(2.0 * np.pi * (freq * mult + detune) * t + phase + 0.8)
        s += amp * 0.45 * np.sin(2.0 * np.pi * (freq * mult - detune * 0.8) * t + phase + 1.9)
    lfo = 1.0 + 0.11 * np.sin(2.0 * np.pi * 0.105 * t + phase)
    return s * fade(n, 0.95, 1.35) * lfo


def bass_note(freq: float, dur: float) -> np.ndarray:
    """Warm rounded sub-bass foundation."""
    n = int(round(dur * SR))
    t = t_axis(n)
    s = np.sin(2.0 * np.pi * freq * t) + 0.14 * np.sin(2.0 * np.pi * 2.0 * freq * t)
    env = fade(n, 0.065, 0.35) * np.exp(-t / 1.15)
    return s * env


def felt_note(
    freq: float,
    dur: float = 2.4,
    rng: np.random.Generator | None = None,
    phase: float = 0.0,
    hammer_gain: float = 0.028,
) -> np.ndarray:
    """Single felt-piano note with true per-partial `tau` decay & muted felt hammer thump."""
    if rng is None:
        rng = np.random.default_rng(RNG_SEED)
    n = int(round(dur * SR))
    t = t_axis(n)
    note = np.zeros(n, dtype=np.float64)
    # Fixed per-partial decay: upper harmonics decay much faster than the warm fundamental
    for mult, amp, tau in FELT_PARTIALS:
        partial_env = np.exp(-t / tau)
        for cents in (-0.85, 0.85):  # subtle double-string chorus
            f = freq * mult * (2.0 ** (cents / 1200.0))
            note += (amp * 0.5) * partial_env * np.sin(2.0 * np.pi * f * t + phase)

    # Rounded felt attack (26 ms raised-cosine) + gentle release
    note *= fade(n, 0.026, 0.42)

    # Soft muted hammer thump (low-passed at 360 Hz -> warm body, zero click)
    if hammer_gain > 0.0:
        raw_noise = rng.standard_normal(n) * np.exp(-t / 0.011)
        hammer = fft_butter(raw_noise, lp_hz=FELT_HAMMER_LPF_HZ, hp_hz=45.0, order=2)
        hammer *= hammer_gain / (float(np.max(np.abs(hammer))) + 1e-12) * 0.18
        note += hammer * fade(n, 0.004, 0.02)

    return note


def felt_chord(
    notes: list[float],
    dur: float = 2.6,
    roll: float = 0.046,
    rng: np.random.Generator | None = None,
) -> np.ndarray:
    """Warm rolled felt-piano chord (>90% spectral energy below 1 kHz)."""
    if rng is None:
        rng = np.random.default_rng(RNG_SEED)
    n = int(round(dur * SR))
    out = np.zeros((2, n), dtype=np.float64)
    pans = [-0.46, -0.22, 0.0, 0.24, 0.46, -0.35, 0.35]
    for i, freq in enumerate(notes):
        sig = felt_note(freq, dur=dur, rng=rng, phase=0.37 * i, hammer_gain=0.026)
        sig2 = pan(sig, pans[i % len(pans)])
        at = int(round(i * roll * SR))
        j1 = min(n, at + n)
        if j1 > at:
            out[:, at:j1] += sig2[:, : j1 - at]
    return out * fade(n, 0.0, 0.85)


def ocean_breeze_ambience(n_samples: int, seed: int = AMBIENCE_SEED) -> np.ndarray:
    """Continuous stereo synthesized ocean/breeze pink-noise bed (~180-1100 Hz, -39 dBFS)."""
    local_rng = np.random.default_rng(seed)
    t = t_axis(n_samples)
    out = np.zeros((2, n_samples), dtype=np.float64)
    freqs = np.fft.rfftfreq(n_samples, 1.0 / SR)
    # 1/sqrt(f) pink magnitude shaping
    pink_mag = 1.0 / np.sqrt(np.maximum(freqs, 20.0))
    pink_mag[0] = 0.0

    for ch in range(2):
        white = local_rng.standard_normal(n_samples)
        spec = np.fft.rfft(white) * pink_mag
        out[ch] = np.fft.irfft(spec, n=n_samples)

    # Smooth band-pass 180..1100 Hz (no rumble, no harsh hiss)
    out = fft_butter(out, lp_hz=AMBIENCE_LPF_HZ, hp_hz=AMBIENCE_HPF_HZ, order=2)

    # Slow stereo-offset wave LFOs evoking gentle shoreline / evening breeze
    lfo_l = 0.62 + 0.38 * (0.5 + 0.5 * np.sin(2.0 * np.pi * AMBIENCE_WAVE_HZ_L * t + 0.4))
    lfo_r = 0.62 + 0.38 * (0.5 + 0.5 * np.sin(2.0 * np.pi * AMBIENCE_WAVE_HZ_R * t + 2.1))
    out[0] *= lfo_l
    out[1] *= lfo_r

    # Smooth ends & calibrate exact RMS level (-39 dBFS)
    out *= fade(n_samples, 0.85, 2.2)
    out *= db(AMBIENCE_LEVEL_DB) / (rms(out) + 1e-12)
    return out


def chime(freq: float = 659.25, dur: float = 1.15) -> np.ndarray:
    """Warm celesta/marimba harmonic chime — soft wooden/mallet onset, never shrill."""
    n = int(round(dur * SR))
    t = t_axis(n)
    # Warm harmonic blend with fast upper-partial decay (zero harsh FM sidebands)
    s = (
        1.00 * np.sin(2.0 * np.pi * freq * t) * np.exp(-t / 0.34)
        + 0.24 * np.sin(2.0 * np.pi * 2.0 * freq * t + 0.3) * np.exp(-t / 0.14)
        + 0.08 * np.sin(2.0 * np.pi * 3.0 * freq * t + 0.7) * np.exp(-t / 0.065)
        + 0.12 * np.sin(2.0 * np.pi * 0.5 * freq * t) * np.exp(-t / 0.24)  # warm sub-octave body
    )
    return s * fade(n, 0.008, 0.12)


def pop(rng: np.random.Generator) -> np.ndarray:
    """Soft tactile water-drop / muted bubble pop for mixer track landing."""
    n = int(round(0.18 * SR))
    t = t_axis(n)
    f = 420.0 * np.exp(-t / 0.032) + 210.0
    s = np.sin(2.0 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.048)
    s += 0.04 * rng.standard_normal(n) * np.exp(-t / 0.007)
    s = fft_butter(s, lp_hz=1500.0, hp_hz=90.0, order=2)
    return s * fade(n, 0.004, 0.025)


def swell(dur: float = 2.0, rng: np.random.Generator | None = None) -> np.ndarray:
    """Warm breathing air + Cmaj9 harmonic swell into the ending."""
    if rng is None:
        rng = np.random.default_rng(RNG_SEED)
    n = int(round(dur * SR))
    t = t_axis(n)
    peak = dur * 0.56
    env = np.where(t < peak, (t / peak) ** 2.2, np.exp(-(t - peak) / 0.42))
    env *= fade(n, 0.06, 0.30)

    # Soft airy filtered noise breath (LPF 900 Hz, HPF 200 Hz -> velvety, zero harsh static)
    air = fft_butter(rng.standard_normal((2, n)), lp_hz=900.0, hp_hz=200.0, order=2)
    air *= 0.22 / (rms(air) + 1e-12) * 0.09

    # Warm breathing harmonic chord (C3 + G3 + B3 + E4)
    chord = np.zeros(n, dtype=np.float64)
    for f, a in ((130.81, 0.48), (196.00, 0.34), (246.94, 0.22), (329.63, 0.16)):
        chord += a * np.sin(2.0 * np.pi * f * t + 0.18 * np.sin(2.0 * np.pi * 0.6 * t))
    chord_st = np.vstack([chord, chord]) * 0.42
    return (air + chord_st) * env


# ------------------------------------------------------------------ BGM Builder
def _build_bgm_core(n_samples: int, bpm: float, section_fn) -> np.ndarray:
    """Shared deterministic ambient BGM generator (used by both main promo & audition)."""
    local_rng = np.random.default_rng(RNG_SEED + 11)
    beat = 60.0 / bpm
    total_sec = n_samples / SR
    bars = int(math.ceil(total_sec / (4.0 * beat)))

    pad_buf = np.zeros((2, n_samples), dtype=np.float64)
    motif_buf = np.zeros((2, n_samples), dtype=np.float64)
    echo_buf = np.zeros((2, n_samples), dtype=np.float64)
    bass_buf = np.zeros((2, n_samples), dtype=np.float64)

    for bar in range(bars):
        bar_start = bar * 4.0 * beat
        if bar_start >= total_sec:
            break
        sec = section_fn(bar_start)
        chord = ENDING_CHORD if sec == "ending" else CHORDS[bar % len(CHORDS)]

        # 1. Warm breathing pad (overlapping 4-beat chords)
        pg = PAD_GAIN_BY_SECTION.get(sec, 0.82)
        for i, f in enumerate(chord["pad"]):
            g = 0.055 * pg * (1.0 if i < 3 else 0.68)
            note = pad_note(f, 4.0 * beat + 1.6, detune=0.11 + 0.02 * i, phase=0.5 * i + 0.3 * bar)
            add(pad_buf, pan(note * g, -0.52 + 0.26 * i), bar_start)

        # 2. Gentle warm sub-bass foundation on beat 1 (and soft beat 3)
        if BASS_SECTIONS.get(sec, True):
            for b, amp in ((0.0, 0.165), (2.0, 0.095)):
                at = bar_start + b * beat
                if at < total_sec:
                    add(bass_buf, bass_note(chord["root"], beat * 1.9) * amp, at)

        # 3. Delicate sparse felt-piano upper-register notes (replaces harsh FM pluck)
        if FELT_MOTIF_SECTIONS.get(sec, True):
            events = SPARSE_MOTIF_EVENTS if (bar % 2 == 0) else SPARSE_MOTIF_ALT
            sec_scale = 0.048 if sec != "ending" else 0.042
            for b_off, idx, g_scale, p_val in events:
                at = bar_start + b_off * beat
                if at >= total_sec:
                    break
                f = chord["motif"][idx % len(chord["motif"])]
                fn = felt_note(f, dur=2.1, rng=local_rng, phase=0.4 * bar + idx, hammer_gain=0.014) * (sec_scale * g_scale)
                add(motif_buf, pan(fn, p_val), at)
                # Cozy dark room echo (dotted quarter + half bar, opposite stereo side)
                add(echo_buf, pan(fn * 0.28, -p_val * 0.8), at + 0.75 * beat)
                add(echo_buf, pan(fn * 0.10, p_val * 0.5), at + 1.50 * beat)

    # Filter pad & room echo for silky warmth (keep vocal presence band 1.5-4 kHz wide open!)
    pad_buf = fft_butter(pad_buf, lp_hz=PAD_LPF_HZ, hp_hz=55.0, order=2)
    echo_buf = fft_butter(echo_buf, lp_hz=FELT_ECHO_LPF_HZ, hp_hz=120.0, order=2)
    bass_buf = fft_butter(bass_buf, lp_hz=240.0, hp_hz=32.0, order=2)

    music = pad_buf + motif_buf + echo_buf + bass_buf
    music *= fade(n_samples, 0.45, 2.2)

    # Normalize musical bed before adding the calibrated -39 dBFS ocean/breeze bed
    music *= db(BGM_MUSIC_RMS_DB) / (rms(music) + 1e-12)

    ambience = ocean_breeze_ambience(n_samples)
    bgm = music + ambience

    peak = float(np.max(np.abs(bgm)))
    if peak > db(BGM_PEAK_CEIL_DB):
        bgm *= db(BGM_PEAK_CEIL_DB) / peak
    return bgm


def build_bgm(tl: dict) -> np.ndarray:
    fps = tl["fps"]
    n_samples = int(round(tl["totalFrames"] / fps * SR))
    return _build_bgm_core(n_samples, float(tl["bpm"]), lambda sec: shot_at(tl, sec * fps + 2))


def render_audition_bgm(duration_sec: float) -> np.ndarray:
    """Render a standalone healing O Relax ambient bed of `duration_sec` seconds for audition clips."""
    n_samples = int(round(duration_sec * SR))
    return _build_bgm_core(n_samples, DEFAULT_BPM, lambda sec: "ending" if sec > duration_sec - 3.8 else "original")


# ------------------------------------------------------------------ SFX Builder
def build_sfx(tl: dict) -> np.ndarray:
    local_rng = np.random.default_rng(RNG_SEED + 23)
    fps = tl["fps"]
    n_samples = int(round(tl["totalFrames"] / fps * SR))
    buf = np.zeros((2, n_samples), dtype=np.float64)
    chime_n = 0
    felt_n = 0
    for i, cue in enumerate(tl["sfx"]):
        at = cue["frame"] / fps
        gain = db(cue.get("gainDb", 0.0))
        name = cue["name"]
        if name == "felt":
            chord = FELT_CHORDS[felt_n % len(FELT_CHORDS)]
            felt_n += 1
            add(buf, felt_chord(chord, rng=local_rng) * 0.34 * gain, at - 0.12)
        elif name == "chime":
            f = CHIME_NOTES[chime_n % len(CHIME_NOTES)]
            chime_n += 1
            add(buf, pan(chime(f) * 0.36 * gain, -0.10 if chime_n % 2 == 0 else 0.10), at)
            add(buf, pan(chime(f * 1.5, 0.72) * 0.11 * gain, 0.16 if chime_n % 2 == 0 else -0.16), at + 0.045)
        elif name == "pop":
            add(buf, pop(local_rng) * 0.44 * gain, at)
        elif name == "swell":
            add(buf, swell(2.0, rng=local_rng) * 0.42 * gain, at)
        else:
            raise ValueError(f"unknown sfx {name} at cue {i}")
    peak = float(np.max(np.abs(buf)))
    if peak > db(SFX_PEAK_CEIL_DB):
        buf *= db(SFX_PEAK_CEIL_DB) / peak
    return buf


# ------------------------------------------------------------------ VO Bus Builder
def build_vo(tl: dict) -> np.ndarray:
    fps = tl["fps"]
    n_samples = int(round(tl["totalFrames"] / fps * SR))
    bus = np.zeros((1, n_samples), dtype=np.float64)
    for line in tl["lines"]:
        wav = BUILD / "vo" / f"{line['id']}.wav"
        with wave.open(str(wav), "rb") as w:
            assert w.getframerate() == SR and w.getnchannels() == 1, line["id"]
            data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768.0
        # Normalize per-line loudness over active speech frames (> -42 dBFS)
        data = data * (db(VO_TARGET_RMS_DB) / (active_rms(data) + 1e-12))
        peak = float(np.max(np.abs(data)))
        if peak > db(VO_PEAK_CEIL_DB):
            data *= db(VO_PEAK_CEIL_DB) / peak
        # Tiny 4 ms edge fades to eliminate any cut clicks
        data *= fade(len(data), 0.004, 0.006)
        i0 = int(round(line["start"] / fps * SR))
        i1 = min(n_samples, i0 + len(data))
        if i1 > i0 and i0 >= 0:
            bus[0, i0:i1] += data[: i1 - i0]
    return bus


def write_wav(path: pathlib.Path, data: np.ndarray) -> None:
    """data: (channels, n) float in [-1, 1] -> 16-bit PCM."""
    ch, _ = data.shape
    pcm = np.clip(data.T, -1.0, 1.0)
    if ch == 1:
        pcm = pcm[:, 0]
    pcm = (pcm * 32767.0).round().astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(ch)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def main() -> int:
    tl = json.loads((BUILD / "timeline.json").read_text(encoding="utf-8"))
    BUILD.mkdir(parents=True, exist_ok=True)
    bgm = build_bgm(tl)
    sfx = build_sfx(tl)
    vo = build_vo(tl)
    for name, data in (("bgm", bgm), ("sfx", sfx), ("vo_bus", vo)):
        write_wav(BUILD / f"{name}.wav", data)
        print(
            f"{name:<6} {data.shape[1] / SR:6.3f}s  "
            f"rms {20 * math.log10(rms(data) + 1e-12):6.1f} dBFS  "
            f"peak {20 * math.log10(float(np.max(np.abs(data))) + 1e-12):6.1f} dBFS"
        )
    expect = tl["totalFrames"] / tl["fps"]
    print(
        f"target duration {expect:.3f}s ({tl['totalFrames']} frames @ {tl['fps']} fps, "
        f"{tl['bpm']} BPM, {len(tl['sfx'])} cues, {len(tl['lines'])} lines)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
