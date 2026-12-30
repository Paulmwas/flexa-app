"""Writes the two countdown beeps (assets/sounds/*.wav). Run: python scripts/make-sounds.py

Soft sine tones with a short fade in and out so they don't click:
- tick.wav: 3, 2, 1 (880 Hz, 90 ms)
- go.wav: start (1320 Hz, 260 ms)
"""
import math
import struct
import wave
from pathlib import Path

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "assets" / "sounds"


def tone(path: Path, freq: float, ms: int, volume: float = 0.5, fade_ms: int = 12) -> None:
    n = int(RATE * ms / 1000)
    fade = int(RATE * fade_ms / 1000)
    frames = bytearray()
    for i in range(n):
        env = min(1.0, i / fade, (n - 1 - i) / fade)
        sample = volume * env * math.sin(2 * math.pi * freq * i / RATE)
        frames += struct.pack("<h", int(sample * 32767))
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(bytes(frames))


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    tone(OUT / "tick.wav", 880, 90)
    tone(OUT / "go.wav", 1320, 260)
    print("wrote", sorted(p.name for p in OUT.iterdir()))
