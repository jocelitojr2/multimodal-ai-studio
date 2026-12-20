"""Conversão de forma de onda (float) para WAV PCM 16 bits em memória."""
from __future__ import annotations

import io
import wave

import numpy as np


def to_wav_bytes(waveform: np.ndarray, sample_rate: int) -> bytes:
    audio = np.asarray(waveform, dtype=np.float32).squeeze()
    if audio.ndim != 1:
        raise ValueError("A forma de onda precisa ter um único canal.")
    peak = float(np.max(np.abs(audio))) if audio.size else 0.0
    if peak > 1.0:
        audio = audio / peak  # evita clipping
    pcm = (np.clip(audio, -1.0, 1.0) * 32767).astype("<i2")
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(sample_rate)
        wav.writeframes(pcm.tobytes())
    return buffer.getvalue()


def silence(sample_rate: int, seconds: float) -> np.ndarray:
    return np.zeros(int(sample_rate * seconds), dtype=np.float32)
