#!/usr/bin/env python3
"""Narration generator & audition renderer for the O Relax promo.

Reads src/lines.json, synthesises every line with edge-tts (zh-CN-YunxiNeural
with calm rate/pitch by default) and records word-level timings so the Remotion
timeline can anchor effects to the exit of a specific word (sayAt(lineId, word)).

Supports an optional per-line `speak` field (text sent to edge-tts for natural
pronunciation control while `text` is kept verbatim for captions/UI), plus
optional per-line `voice`, `rate`, and `pitch` overrides.

Outputs
  build/vo/<id>.mp3        raw TTS audio
  build/vo/<id>.wav        48 kHz mono PCM (used by synth.py to build vo_bus)
  src/generated/vo.json    { id: {text, speak?, voice, rate, pitch, durMs, words:[{text, t0, t1}]} }

Audition mode (`--audition`):
  Renders 3 short (10–15 s) comparison clips mixing opening + feature + `end2`
  over the healing O Relax ambient BGM bed into the audition folder along with
  an `audition/README.md` detailing exact voice/rate/pitch/`speak` parameters.
"""
import argparse
import asyncio
import json
import math
import pathlib
import subprocess
import sys
import wave

import edge_tts
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[1]
LINES = ROOT / "src" / "lines.json"
VO_OUT = ROOT / "src" / "generated" / "vo.json"
VO_DIR = ROOT / "build" / "vo"
DEFAULT_AUDITION_DIR = ROOT.parent.parent / "orelax-maint-run6-2027-01-02" / "promo" / "audition"

# Main promo defaults — softened warm Xiaoxiao delivery (paired with silky warmth/de-ess EQ in mix.sh)
DEFAULT_VOICE = "zh-CN-XiaoxiaoNeural"
DEFAULT_RATE = "-8%"
DEFAULT_PITCH = "-3Hz"

# 3 warm emotional female audition presets (matching 'o-duo' / 欧多 pronunciation)
AUDITION_PRESETS = [
    {
        "slug": "04-ava-warm-oduo",
        "title": "Option 04 · 温暖情绪陪伴女声（AvaMultilingual）+ 欧多",
        "voice": "en-US-AvaMultilingualNeural",
        "rate": "-5%",
        "pitch": "+0Hz",
        "oddo_speak": "欧多",
        "notes": "最像真人陪伴聊天的温暖呼吸感女声，情绪饱满柔和、零播音腔，中英混读极为丝滑；oddo 读作「欧多」。",
    },
    {
        "slug": "05-hsiaochen-healing-oduo",
        "title": "Option 05 · 温柔助眠治愈女声（HsiaoChen）+ 欧多",
        "voice": "zh-TW-HsiaoChenNeural",
        "rate": "-5%",
        "pitch": "-1Hz",
        "oddo_speak": "欧多",
        "notes": "经典温柔助眠/冥想陪伴女声，声线绵软松弛、完全不冲耳；oddo 读作「欧多」。",
    },
    {
        "slug": "06-xiaoyi-gentle-oduo",
        "title": "Option 06 · 轻柔亲近大陆女声（Xiaoyi）+ 欧多",
        "voice": "zh-CN-XiaoyiNeural",
        "rate": "-6%",
        "pitch": "-1Hz",
        "oddo_speak": "欧多",
        "notes": "标准大陆普通话（zh-CN）里情绪最柔和自然的女声，比晓晓少了播音硬感；oddo 读作「欧多」。",
    },
]


def ffmpeg_exe() -> str:
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:  # pragma: no cover
        return "ffmpeg"


async def synth_line(speak_text: str, voice: str, rate: str, pitch: str) -> tuple[bytes, list[dict]]:
    comm = edge_tts.Communicate(speak_text, voice, rate=rate, pitch=pitch, boundary="WordBoundary")
    audio = bytearray()
    words: list[dict] = []
    async for chunk in comm.stream():
        if chunk["type"] == "audio":
            audio.extend(chunk["data"])
        elif chunk["type"] == "WordBoundary":
            t0 = chunk["offset"] / 10000.0
            t1 = (chunk["offset"] + chunk["duration"]) / 10000.0
            words.append({"text": chunk["text"], "t0": round(t0, 1), "t1": round(t1, 1)})
    return bytes(audio), words


def synth_with_retry(speak_text: str, voice: str, rate: str, pitch: str, label: str) -> tuple[bytes, list[dict]]:
    for attempt in range(3):
        try:
            return asyncio.run(synth_line(speak_text, voice, rate, pitch))
        except Exception as exc:  # network hiccup -> retry
            if attempt == 2:
                raise
            print(f"  retry {label}: {exc}", file=sys.stderr)
    raise RuntimeError("unreachable")


def to_wav(mp3: pathlib.Path, wav: pathlib.Path) -> float:
    subprocess.run(
        [ffmpeg_exe(), "-hide_banner", "-loglevel", "error", "-y", "-i", str(mp3),
         "-ar", "48000", "-ac", "1", "-c:a", "pcm_s16le", str(wav)],
        check=True,
    )
    with wave.open(str(wav), "rb") as w:
        return w.getnframes() / w.getframerate() * 1000.0


def _active_rms(x: np.ndarray, sr: int = 48000, thresh_db: float = -42.0) -> float:
    win = int(0.02 * sr)
    n_frames = len(x) // win
    if n_frames == 0:
        return float(np.sqrt(np.mean(np.square(x)) + 1e-15))
    frames = x[: n_frames * win].reshape(n_frames, win)
    frame_rms = np.sqrt(np.mean(np.square(frames), axis=1) + 1e-15)
    active = frame_rms[frame_rms > 10.0 ** (thresh_db / 20.0)]
    if len(active) == 0:
        return float(np.sqrt(np.mean(np.square(x)) + 1e-15))
    return float(np.sqrt(np.mean(np.square(active))))


def render_audition(audition_dir: pathlib.Path) -> int:
    """Render 3 short audition samples mixed with the healing O Relax BGM bed."""
    # Import sibling synth.py cleanly
    tools_dir = str(pathlib.Path(__file__).resolve().parent)
    if tools_dir not in sys.path:
        sys.path.insert(0, tools_dir)
    import synth  # noqa: E402

    audition_dir.mkdir(parents=True, exist_ok=True)
    tmp_dir = ROOT / "build" / "audition_tmp"
    tmp_dir.mkdir(parents=True, exist_ok=True)

    ff = ffmpeg_exe()
    sr = synth.SR
    rows_md: list[str] = []

    for preset in AUDITION_PRESETS:
        slug = preset["slug"]
        voice = preset["voice"]
        rate = preset["rate"]
        pitch = preset["pitch"]
        oddo_speak = preset["oddo_speak"]

        # Opening + feature line + oddo tribute line (~11–12 s speech, ~14 s total with bed)
        sample_lines = [
            ("title", "O Relax，社区维护版。"),
            ("clipA", "选个场景，白噪音立刻响起。"),
            ("chg7", "非 ColorOS 手机也可以使用了。"),
            ("end2", f"感谢{oddo_speak}曾经的付出。"),
        ]

        segments: list[np.ndarray] = []
        for lid, spk in sample_lines:
            mp3_p = tmp_dir / f"{slug}_{lid}.mp3"
            wav_p = tmp_dir / f"{slug}_{lid}.wav"
            audio, _ = synth_with_retry(spk, voice, rate, pitch, f"{slug}:{lid}")
            mp3_p.write_bytes(audio)
            to_wav(mp3_p, wav_p)
            with wave.open(str(wav_p), "rb") as w:
                data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768.0
            # Normalize active speech to -16.5 dBFS
            ar = _active_rms(data, sr)
            data = data * (10.0 ** (-16.5 / 20.0) / (ar + 1e-12))
            pk = float(np.max(np.abs(data)))
            ceil = 10.0 ** (-3.0 / 20.0)
            if pk > ceil:
                data *= ceil / pk
            segments.append(data)

        lead_s = 1.0
        gap_s = 0.45
        tail_s = 1.6
        total_s = lead_s + sum(len(s) / sr for s in segments) + gap_s * (len(segments) - 1) + tail_s
        n_total = int(round(total_s * sr))

        vo_bus = np.zeros((1, n_total), dtype=np.float64)
        cursor = int(round(lead_s * sr))
        for seg in segments:
            i1 = min(n_total, cursor + len(seg))
            vo_bus[0, cursor:i1] += seg[: i1 - cursor]
            cursor += len(seg) + int(round(gap_s * sr))

        # Build matching healing ambient BGM bed + opening felt-piano welcome chord
        bgm = synth.render_audition_bgm(total_s)
        if bgm.shape[1] < n_total:
            bgm = np.pad(bgm, ((0, 0), (0, n_total - bgm.shape[1])))
        else:
            bgm = bgm[:, :n_total]
        # Add one gentle felt-piano chord before the ending line so user also hears the felt transition
        end2_at = total_s - tail_s - (len(segments[-1]) / sr) - 0.35
        sfx = np.zeros((2, n_total), dtype=np.float64)
        synth.add(sfx, synth.felt_chord(synth.FELT_CHORDS[1]) * 0.24, max(0.2, end2_at))

        bgm_wav = tmp_dir / f"{slug}_bgm.wav"
        sfx_wav = tmp_dir / f"{slug}_sfx.wav"
        vo_wav = tmp_dir / f"{slug}_vo.wav"
        pre_wav = tmp_dir / f"{slug}_pre.wav"
        out_mp3 = audition_dir / f"{slug}.mp3"

        synth.write_wav(bgm_wav, bgm)
        synth.write_wav(sfx_wav, sfx)
        synth.write_wav(vo_wav, vo_bus)

        # Mix with silky vocal warmth/de-ess EQ + BGM-only sidechain ducking (matches mix.sh)
        subprocess.run(
            [
                ff, "-hide_banner", "-loglevel", "error", "-y",
                "-i", str(bgm_wav), "-i", str(sfx_wav), "-i", str(vo_wav),
                "-filter_complex",
                "[2:a]pan=stereo|c0=c0|c1=c0,highpass=f=85,"
                "equalizer=f=220:t=q:w=0.9:g=1.2,equalizer=f=3400:t=q:w=1.2:g=-1.5,"
                "equalizer=f=6400:t=q:w=1.3:g=-2.8,highshelf=f=9000:t=q:w=0.7:g=-1.8,"
                "acompressor=threshold=0.05:ratio=3.0:attack=14:release=160:knee=4:makeup=1.9,"
                "alimiter=limit=0.398:attack=5:release=60:level=false,asplit=2[vo_sc][vo_mix];"
                "[0:a][vo_sc]sidechaincompress=threshold=0.025:ratio=4.5:attack=15:release=520:knee=4[bgm_ducked];"
                f"[bgm_ducked][1:a][vo_mix]amix=inputs=3:duration=longest:normalize=0,apad=whole_dur={total_s:.3f},atrim=0:{total_s:.3f}[pre]",
                "-map", "[pre]", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(pre_wav),
            ],
            check=True,
        )

        # Two-pass loudnorm (-15 LUFS, -1.5 dBTP) -> crisp 192k MP3
        p1 = subprocess.run(
            [ff, "-hide_banner", "-i", str(pre_wav),
             "-af", "loudnorm=I=-15:TP=-1.5:LRA=11:print_format=json",
             "-f", "null", "-"],
            capture_output=True, text=True, check=True,
        )
        raw = p1.stderr
        js = json.loads(raw[raw.rfind("{"):raw.rfind("}") + 1])
        af2 = (
            f"loudnorm=I=-15:TP=-1.5:LRA=11:"
            f"measured_I={js['input_i']}:measured_TP={js['input_tp']}:"
            f"measured_LRA={js['input_lra']}:measured_thresh={js['input_thresh']}:"
            f"offset={js['target_offset']}:linear=true"
        )
        subprocess.run(
            [ff, "-hide_banner", "-loglevel", "error", "-y",
             "-i", str(pre_wav), "-af", af2,
             "-ar", "48000", "-ac", "2", "-c:a", "libmp3lame", "-b:a", "192k", str(out_mp3)],
            check=True,
        )

        print(f"audition -> {out_mp3.name} ({total_s:.2f}s, {voice}, rate={rate}, pitch={pitch}, oddo='{oddo_speak}')")
        rows_md.append(
            f"| `{out_mp3.name}` | `{voice}` | `{rate}` | `{pitch}` | `感谢 {oddo_speak} 曾经的付出。` | {total_s:.1f} s | {preset['notes']} |"
        )

    readme = f"""# O Relax Promo v5 旁白音色 & `oddo` 读音试听对比包

每个试听样本均为 **13–15 秒** 完整混音片段（含新版治愈环境白噪音/暖垫/轻毡键 BGM 与轻柔毡键钢琴过渡，已做两遍 `loudnorm` -15 LUFS 响度统一），顺序朗读 4 句代表性台词：

1. `O Relax，社区维护版。`（片头）
2. `选个场景，白噪音立刻响起。`（功能演示）
3. `非 ColorOS 手机也可以使用了。`（英中混读）
4. `感谢 oddo 曾经的付出。`（片尾致谢 — 屏幕字幕恒定显示 `oddo`，朗读由 `speak` 字段独立控制）

## 方案对比

| 试听文件 | 音色 (`voice`) | 语速 (`rate`) | 音高 (`pitch`) | `end2` `speak` 读音写法 | 时长 | 听感特点 |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
{chr(10).join(rows_md)}

## 如何一键切换并重渲染

v5 主成片默认采用 **Option 1 (`zh-CN-YunxiNeural`, `rate="-6%"`, `pitch="-1Hz"`, `speak="感谢 O-D-D-O 曾经的付出。"`)**。

若想切换为其他试听方案，只需在 `orelax-re/promo` 目录运行（或修改 `src/lines.json` 中 `end2` 的 `speak` 字段）：

```bash
# 例：切换为 Option 2（柔化女声 Xiaoxiao + O-D-D-O）
PROMO_PY=../../orelax-maint-run6-2027-01-02/.tools/venv/bin/python \\
  "$PROMO_PY" tools/tts.py --voice zh-CN-XiaoxiaoNeural --rate=-8% --pitch=-3Hz --force

# 若想改用 Oh-do 读法，将 src/lines.json 中 end2.speak 改为 "感谢 Oh-do 曾经的付出。" 后重跑 tts + build
```
"""
    readme_path = audition_dir / "README.md"
    readme_path.write_text(readme, encoding="utf-8")
    print(f"-> {readme_path}")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="Synthesize O Relax promo narration (and optional audition clips).")
    ap.add_argument("--voice", default=DEFAULT_VOICE, help="Default edge-tts voice (default: %(default)s)")
    ap.add_argument("--rate", default=DEFAULT_RATE, help="Default speech rate (default: %(default)s)")
    ap.add_argument("--pitch", default=DEFAULT_PITCH, help="Default pitch shift (default: %(default)s)")
    ap.add_argument("--force", action="store_true", help="Ignore cache and re-synthesize all lines")
    ap.add_argument("--audition", action="store_true", help="Render 3 audition comparison clips + README")
    ap.add_argument("--audition-dir", type=pathlib.Path, default=DEFAULT_AUDITION_DIR,
                    help="Target directory for --audition output")
    args = ap.parse_args()

    if args.audition:
        return render_audition(args.audition_dir)

    lines = json.loads(LINES.read_text(encoding="utf-8"))
    VO_DIR.mkdir(parents=True, exist_ok=True)
    VO_OUT.parent.mkdir(parents=True, exist_ok=True)
    old = json.loads(VO_OUT.read_text(encoding="utf-8")) if VO_OUT.exists() else {}

    out: dict[str, dict] = {}
    for line in lines:
        lid = line["id"]
        text = line["text"]
        speak = line.get("speak")  # optional TTS override; None means use text
        speak_eff = speak if speak is not None else text
        voice = line.get("voice", args.voice)
        rate = line.get("rate", args.rate)
        pitch = line.get("pitch", args.pitch)

        mp3 = VO_DIR / f"{lid}.mp3"
        wav = VO_DIR / f"{lid}.wav"
        prev = old.get(lid)
        prev_speak_eff = (prev.get("speak") if prev.get("speak") is not None else prev.get("text")) if prev else None
        cached = (
            not args.force
            and prev is not None
            and prev.get("text") == text
            and prev_speak_eff == speak_eff
            and prev.get("voice") == voice
            and prev.get("rate") == rate
            and prev.get("pitch", "+0Hz") == pitch
            and mp3.exists()
            and wav.exists()
        )
        if not cached:
            audio, words = synth_with_retry(speak_eff, voice, rate, pitch, lid)
            mp3.write_bytes(audio)
            dur_ms = to_wav(mp3, wav)
            entry: dict = {
                "text": text,
            }
            if speak is not None:
                entry["speak"] = speak
            entry.update({
                "voice": voice,
                "rate": rate,
                "pitch": pitch,
                "durMs": round(dur_ms, 1),
                "words": words,
            })
        else:
            entry = prev
        out[lid] = entry
        tag = f" [speak: {speak}]" if speak is not None else ""
        print(f"{lid:<6} {entry['durMs'] / 1000:5.2f}s  {len(entry['words']):2d} words  {text}{tag}")

    VO_OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    total = sum(v["durMs"] for v in out.values()) / 1000.0
    print(f"-> {VO_OUT.relative_to(ROOT)}  ({len(out)} lines, {total:.2f}s of speech, voice={args.voice} rate={args.rate} pitch={args.pitch})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
