#!/usr/bin/env python3
"""Narration generator for the O Relax promo.

Reads src/lines.json, synthesises every line with edge-tts (zh-CN-XiaoxiaoNeural
by default) and records word-level timings so the Remotion timeline can anchor
effects to the exit of a specific word (sayAt(lineId, word)).

Outputs
  build/vo/<id>.mp3        raw TTS audio
  build/vo/<id>.wav        48 kHz mono PCM (used by synth.py to build vo_bus)
  src/generated/vo.json    { id: {text, durMs, words:[{text, t0, t1}]} }

t0 / t1 are milliseconds from the start of the line's audio (edge-tts reports
them in 100 ns units). A line is regenerated when its text/voice/rate changed
or --force is given, so re-running is cheap.
"""
import argparse
import asyncio
import json
import pathlib
import subprocess
import sys
import wave

import edge_tts

ROOT = pathlib.Path(__file__).resolve().parents[1]
LINES = ROOT / "src" / "lines.json"
VO_OUT = ROOT / "src" / "generated" / "vo.json"
VO_DIR = ROOT / "build" / "vo"
DEFAULT_VOICE = "zh-CN-XiaoxiaoNeural"


def ffmpeg_exe() -> str:
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:  # pragma: no cover
        return "ffmpeg"


async def synth_line(text: str, voice: str, rate: str) -> tuple[bytes, list[dict]]:
    comm = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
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


def to_wav(mp3: pathlib.Path, wav: pathlib.Path) -> float:
    subprocess.run(
        [ffmpeg_exe(), "-hide_banner", "-loglevel", "error", "-y", "-i", str(mp3),
         "-ar", "48000", "-ac", "1", "-c:a", "pcm_s16le", str(wav)],
        check=True,
    )
    with wave.open(str(wav), "rb") as w:
        return w.getnframes() / w.getframerate() * 1000.0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", default=DEFAULT_VOICE)
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    lines = json.loads(LINES.read_text(encoding="utf-8"))
    VO_DIR.mkdir(parents=True, exist_ok=True)
    VO_OUT.parent.mkdir(parents=True, exist_ok=True)
    old = json.loads(VO_OUT.read_text(encoding="utf-8")) if VO_OUT.exists() else {}

    out: dict[str, dict] = {}
    for line in lines:
        lid, text = line["id"], line["text"]
        voice = line.get("voice", args.voice)
        rate = line.get("rate", "+0%")
        mp3 = VO_DIR / f"{lid}.mp3"
        wav = VO_DIR / f"{lid}.wav"
        prev = old.get(lid)
        cached = (
            not args.force and prev is not None and prev.get("text") == text
            and prev.get("voice", args.voice) == voice and prev.get("rate", "+0%") == rate
            and mp3.exists() and wav.exists()
        )
        if not cached:
            for attempt in range(3):
                try:
                    audio, words = asyncio.run(synth_line(text, voice, rate))
                    break
                except Exception as exc:  # network hiccup -> retry
                    if attempt == 2:
                        raise
                    print(f"  retry {lid}: {exc}", file=sys.stderr)
            mp3.write_bytes(audio)
            dur_ms = to_wav(mp3, wav)
            entry = {
                "text": text, "voice": voice, "rate": rate,
                "durMs": round(dur_ms, 1), "words": words,
            }
        else:
            entry = prev
        out[lid] = entry
        print(f"{lid:<6} {entry['durMs'] / 1000:5.2f}s  {len(entry['words']):2d} words  {text}")

    VO_OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    total = sum(v["durMs"] for v in out.values()) / 1000.0
    print(f"-> {VO_OUT.relative_to(ROOT)}  ({len(out)} lines, {total:.2f}s of speech)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
