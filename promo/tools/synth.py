#!/usr/bin/env python3
"""Code-synthesised score + sound effects + narration bus for the O Relax promo.

Reads build/timeline.json (written by tools/dump_timeline.ts) and writes, at 48 kHz:

  build/bgm.wav     90 BPM ambient bed (pad / sub / pluck), arranged by shot
  build/sfx.wav     felt-piano chords (scene cuts), chime (bullets, 定时),
                    pop (mixer tracks), swell (ending)
  build/vo_bus.wav  narration lines placed sample-accurately at their timeline frames

No samples, no third-party audio: everything here is oscillators and pseudo-random noise
(fixed seeds, deterministic). tools/mix.sh then ducks the bed under the voice with
sidechaincompress and loudness-normalises the result.
"""
import json
import math
import pathlib
import wave

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[1]
BUILD = ROOT / "build"
TL = json.loads((BUILD / "timeline.json").read_text(encoding="utf-8"))

SR = 48000
FPS = TL["fps"]
BEAT = 60.0 / TL["bpm"]
N = int(round(TL["totalFrames"] / FPS * SR))

rng = np.random.default_rng(20270102)

# harmony: Am9 / Fmaj7 / Cmaj7 / G6 (roots + pad voicings, Hz)
CHORDS = [
    {"root": 55.00, "pad": [110.00, 164.81, 261.63, 329.63, 392.00], "arp": [440.0, 523.25, 659.25, 783.99, 880.0]},
    {"root": 43.65, "pad": [87.31, 130.81, 220.00, 261.63, 329.63], "arp": [349.23, 440.0, 523.25, 659.25, 698.46]},
    {"root": 65.41, "pad": [130.81, 196.00, 261.63, 329.63, 493.88], "arp": [392.0, 493.88, 523.25, 659.25, 783.99]},
    {"root": 49.00, "pad": [98.00, 146.83, 246.94, 329.63, 440.00], "arp": [392.0, 440.0, 493.88, 587.33, 659.25]},
]
ENDING_CHORD = {"root": 65.41, "pad": [130.81, 196.00, 261.63, 329.63, 392.00], "arp": [523.25, 659.25, 783.99, 987.77, 1046.5]}

ARP_PATTERN = [0, 2, 1, 3, 2, 4, 3, 1]


# ------------------------------------------------------------------ helpers
def t_axis(n: int) -> np.ndarray:
    return np.arange(n, dtype=np.float64) / SR


def rms(x: np.ndarray) -> float:
    return float(np.sqrt(np.mean(np.square(x)) + 1e-15))


def db(x: float) -> float:
    return 10.0 ** (x / 20.0)


def pan(sig: np.ndarray, p: float) -> np.ndarray:
    """p in [-1, 1]; equal-power pan of a mono signal -> (2, n)."""
    a = (p + 1.0) * math.pi / 4.0
    return np.vstack([sig * math.cos(a), sig * math.sin(a)])


def add(buf: np.ndarray, sig: np.ndarray, at_sec: float) -> None:
    i0 = int(round(at_sec * SR))
    if sig.ndim == 1:
        sig = np.vstack([sig, sig])
    i1 = min(buf.shape[1], i0 + sig.shape[1])
    if i1 <= i0 or i0 < 0:
        return
    buf[:, i0:i1] += sig[:, : i1 - i0]


def fade(n: int, a: float, r: float) -> np.ndarray:
    """Linear attack / release envelope over n samples (seconds a, r)."""
    e = np.ones(n)
    na = min(n, max(1, int(a * SR)))
    nr = min(n, max(1, int(r * SR)))
    e[:na] = np.linspace(0.0, 1.0, na)
    e[-nr:] *= np.linspace(1.0, 0.0, nr)
    return e


def shot_at(frame: float) -> str:
    for s in TL["shots"]:
        if s["start"] <= frame < s["start"] + s["dur"]:
            return s["id"]
    return TL["shots"][-1]["id"]


# ------------------------------------------------------------------ voices
def pad_note(freq: float, dur: float, detune: float = 0.12) -> np.ndarray:
    n = int(dur * SR)
    t = t_axis(n)
    s = np.zeros(n)
    for mult, amp in ((1.0, 1.0), (2.0, 0.28), (3.0, 0.09)):
        s += amp * np.sin(2 * np.pi * freq * mult * t)
        s += amp * 0.55 * np.sin(2 * np.pi * (freq * mult + detune) * t + 0.7)
    lfo = 1.0 + 0.12 * np.sin(2 * np.pi * 0.11 * t)
    return s * fade(n, 0.7, 1.1) * lfo


def bass_note(freq: float, dur: float) -> np.ndarray:
    n = int(dur * SR)
    t = t_axis(n)
    s = np.sin(2 * np.pi * freq * t) + 0.22 * np.sin(2 * np.pi * 2 * freq * t)
    env = fade(n, 0.03, 0.25) * np.exp(-t / 0.9)
    return s * env


def pluck(freq: float, dur: float = 0.9, index: float = 1.1, ratio: float = 2.0) -> np.ndarray:
    n = int(dur * SR)
    t = t_axis(n)
    mod = index * np.exp(-t / 0.12) * np.sin(2 * np.pi * ratio * freq * t)
    s = np.sin(2 * np.pi * freq * t + mod)
    s += 0.18 * np.sin(2 * np.pi * 4 * freq * t) * np.exp(-t / 0.08)
    env = fade(n, 0.004, 0.02) * np.exp(-t / 0.30)
    return s * env


def felt_chord(notes: list[float], dur: float = 2.4, roll: float = 0.04) -> np.ndarray:
    """Felt-piano chord: soft-attack mallet tones, gentle hammer thump, rolled.

    Felt piano = the hammer is covered in felt, so the attack is rounded, the
    high partials decay fast and the body rings with a slight chorused detune.
    Notes start `roll` seconds apart (hand roll), stereo via fixed per-note pan.
    """
    n = int(dur * SR)
    t = t_axis(n)
    out = np.zeros((2, n))
    pans = [-0.5, -0.25, 0.0, 0.25, 0.5, -0.4, 0.4]
    for i, freq in enumerate(notes):
        note = np.zeros(n)
        # partials: (multiple, amplitude, decay time constant)
        for mult, amp, tau in ((1.0, 1.0, 1.5), (2.0, 0.30, 0.45), (3.0, 0.10, 0.22), (4.0, 0.045, 0.12)):
            for cents in (-0.9, 0.9):  # light detune chorus
                f = freq * mult * (2.0 ** (cents / 1200.0))
                note += amp * 0.5 * np.sin(2 * np.pi * f * t + 0.3 * i)
        # felt attack: soft 25 ms swell, long decay
        env = fade(n, 0.025, 0.35) * np.exp(-t / 1.35)
        # soft hammer thump, mostly body not click
        hammer = 0.045 * rng.standard_normal(n) * np.exp(-t / 0.010)
        sig = note * env + hammer
        p = pans[i % len(pans)]
        sig2 = pan(sig, p)
        at = int(round(i * roll * SR))
        j1 = min(n, at + n)
        if j1 > at:
            out[:, at:j1] += sig2[:, : j1 - at]
    return out * fade(n, 0.0, 0.8)


# felt-piano chord cycle for the five scene cuts (Am9 / Cmaj9 / Fmaj7 / G6 / Am9)
FELT_CHORDS = [
    [220.00, 261.63, 329.63, 392.00, 493.88],   # A3 C4 E4 G4 B4
    [261.63, 329.63, 392.00, 493.88, 587.33],   # C4 E4 G4 B4 D5
    [174.61, 261.63, 329.63, 440.00, 523.25],   # F3 C4 E4 A4 C5
    [196.00, 293.66, 392.00, 440.00, 587.33],   # G3 D4 G4 A4 D5
    [220.00, 329.63, 440.00, 493.88, 523.25],   # A3 E4 A4 B4 C5
]


def chime(freq: float = 1174.66, dur: float = 1.0) -> np.ndarray:
    n = int(dur * SR)
    t = t_axis(n)
    s = np.sin(2 * np.pi * freq * t + 1.6 * np.exp(-t / 0.09) * np.sin(2 * np.pi * 3.0 * freq * t))
    s += 0.35 * np.sin(2 * np.pi * 1.5 * freq * t) * np.exp(-t / 0.22)
    s += 0.15 * np.sin(2 * np.pi * 2.0 * freq * t) * np.exp(-t / 0.12)
    return s * fade(n, 0.003, 0.05) * np.exp(-t / 0.28)


def pop() -> np.ndarray:
    n = int(0.16 * SR)
    t = t_axis(n)
    f = 660.0 * np.exp(-t / 0.035) + 300.0
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.045)
    s += 0.12 * rng.standard_normal(n) * np.exp(-t / 0.006)
    return s * fade(n, 0.002, 0.02)


def swell(dur: float = 1.9) -> np.ndarray:
    n = int(dur * SR)
    t = t_axis(n)
    peak = 0.95
    env = np.where(t < peak, (t / peak) ** 2.0, np.exp(-(t - peak) / 0.35))
    noise = rng.standard_normal((2, n)) * 0.35
    low = np.sin(2 * np.pi * 82.41 * t + 0.3 * np.sin(2 * np.pi * 0.7 * t))
    out = noise + np.vstack([low, low]) * 0.7
    return out * env


# ------------------------------------------------------------------ BGM
def build_bgm() -> np.ndarray:
    buf = np.zeros((2, N))
    total_beats = TL["totalFrames"] / FPS / BEAT
    bars = int(math.ceil(total_beats / 4.0))

    # section colouring
    pad_gain = {"title": 0.85, "original": 0.8, "clipA": 0.8, "changes": 0.8, "clipB": 0.75, "clipC": 0.8, "ending": 0.95}
    arp_on = {"original": True, "changes": True, "clipC": True, "ending": True}
    bass_on = {"original": True, "clipA": True, "changes": True, "clipB": True, "clipC": True, "ending": True}

    for bar in range(bars):
        bar_start = bar * 4 * BEAT
        if bar_start >= N / SR:
            break
        sec = shot_at(bar_start * FPS + 2)
        chord = ENDING_CHORD if sec == "ending" else CHORDS[bar % len(CHORDS)]

        # pad: re-attack every two bars for a slow pulse; attack overlaps the next chord
        for i, f in enumerate(chord["pad"]):
            g = 0.055 * pad_gain.get(sec, 0.8) * (1.0 if i < 3 else 0.7)
            note = pad_note(f, 4 * BEAT + 1.4)
            add(buf, pan(note * g, (-0.55 + 0.27 * i)), bar_start)

        # sub bass on beats 1 and 3
        if bass_on.get(sec, True):
            for b, amp in ((0, 0.20), (2, 0.15)):
                at = bar_start + b * BEAT
                if at < N / SR:
                    note = bass_note(chord["root"], BEAT * 1.6)
                    add(buf, note * amp, at)

        # plucked arp on eighths
        if arp_on.get(sec, False):
            for k, idx in enumerate(ARP_PATTERN):
                at = bar_start + k * 0.5 * BEAT
                if at >= N / SR:
                    break
                f = chord["arp"][idx]
                g = 0.075 if sec != "ending" else 0.06
                note = pluck(f, 0.85) * g
                add(buf, pan(note, -0.35 if k % 2 == 0 else 0.35), at)
                # ping-pong echo, dotted eighth
                add(buf, pan(note * 0.34, 0.35 if k % 2 == 0 else -0.35), at + 0.75 * BEAT)
                add(buf, pan(note * 0.12, -0.35 if k % 2 == 0 else 0.35), at + 1.5 * BEAT)

    # master: fade in, long fade over the last 1.8 s (ending fade-out starts at 30 f)
    bgm = buf
    bgm[:, : int(0.25 * SR)] *= np.linspace(0.0, 1.0, int(0.25 * SR))
    fo = int(2.2 * SR)
    bgm[:, -fo:] *= np.linspace(1.0, 0.0, fo) ** 1.4

    target_rms = db(-27.0)
    bgm *= target_rms / (rms(bgm) + 1e-12)
    peak = float(np.max(np.abs(bgm)))
    if peak > db(-4.0):
        bgm *= db(-4.0) / peak
    return bgm


# ------------------------------------------------------------------ SFX
def build_sfx() -> np.ndarray:
    buf = np.zeros((2, N))
    chime_notes = [1174.66, 1396.91, 1567.98, 1318.51, 1567.98, 1760.0, 1396.91, 1567.98, 1760.0]
    chime_n = 0
    felt_n = 0
    for i, cue in enumerate(TL["sfx"]):
        at = cue["frame"] / FPS
        gain = db(cue.get("gainDb", 0.0))
        name = cue["name"]
        if name == "felt":
            chord = FELT_CHORDS[felt_n % len(FELT_CHORDS)]
            felt_n += 1
            add(buf, felt_chord(chord) * 0.34 * gain, at - 0.12)
        elif name == "chime":
            f = chime_notes[chime_n % len(chime_notes)]
            chime_n += 1
            add(buf, chime(f) * 0.42 * gain, at)
            add(buf, chime(f * 1.5, 0.7)[: int(0.7 * SR)] * 0.16 * gain, at + 0.04)
        elif name == "pop":
            add(buf, pop() * 0.5 * gain, at)
        elif name == "swell":
            add(buf, swell(1.9) * 0.45 * gain, at)
        else:
            raise ValueError(f"unknown sfx {name} at cue {i}")
    return buf


# ------------------------------------------------------------------ VO bus
def build_vo() -> np.ndarray:
    bus = np.zeros((1, N))
    for line in TL["lines"]:
        wav = BUILD / "vo" / f"{line['id']}.wav"
        with wave.open(str(wav), "rb") as w:
            assert w.getframerate() == SR and w.getnchannels() == 1, line["id"]
            data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768.0
        data = data * (db(-19.0) / (rms(data) + 1e-12))
        peak = float(np.max(np.abs(data)))
        if peak > db(-2.0):
            data *= db(-2.0) / peak
        i0 = int(round(line["start"] / FPS * SR))
        i1 = min(N, i0 + len(data))
        if i1 > i0:
            bus[0, i0:i1] += data[: i1 - i0]
    return bus


def write_wav(path: pathlib.Path, data: np.ndarray) -> None:
    """data: (channels, n) float in [-1, 1] -> 16-bit PCM."""
    ch, n = data.shape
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
    BUILD.mkdir(parents=True, exist_ok=True)
    bgm = build_bgm()
    sfx = build_sfx()
    vo = build_vo()
    for name, data in (("bgm", bgm), ("sfx", sfx), ("vo_bus", vo)):
        write_wav(BUILD / f"{name}.wav", data)
        print(f"{name:<6} {data.shape[1] / SR:6.3f}s  rms {20 * math.log10(rms(data) + 1e-12):6.1f} dBFS  peak {20 * math.log10(float(np.max(np.abs(data))) + 1e-12):6.1f} dBFS")
    expect = N / SR
    print(f"target duration {expect:.3f}s ({TL['totalFrames']} frames @ {FPS} fps, {TL['bpm']} BPM, {len(TL['sfx'])} cues, {len(TL['lines'])} lines)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
