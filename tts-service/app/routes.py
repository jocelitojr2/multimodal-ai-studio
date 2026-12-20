"""Endpoints HTTP do serviço de TTS."""
from __future__ import annotations

import logging
import time

import numpy as np
from flask import Blueprint, Response, current_app, jsonify, request

from .audio import silence, to_wav_bytes
from .errors import BadRequest
from .text import split_sentences

log = logging.getLogger(__name__)
bp = Blueprint("tts", __name__)


@bp.get("/health")
def health():
    return jsonify(status="ok")


@bp.get("/voices")
def voices():
    return jsonify(engines=current_app.extensions["tts_registry"].describe())


@bp.post("/synthesize")
def synthesize():
    payload = request.get_json(silent=True) or {}
    text = str(payload.get("text", "")).strip()
    language = str(payload.get("language", "pt")).strip().lower()[:5]
    engine_name = payload.get("engine")

    settings = current_app.config["TTS_SETTINGS"]
    if not text:
        raise BadRequest("Envie o campo 'text' com o texto a ser falado.")
    if len(text) > settings.max_chars:
        raise BadRequest(f"Texto muito longo: máximo de {settings.max_chars} caracteres.")

    engine = current_app.extensions["tts_registry"].get(engine_name)
    started = time.perf_counter()

    # Trechos curtos: menos memória por inferência e prosódia mais estável.
    parts: list[np.ndarray] = []
    sample_rate = 16000
    model_id = ""
    for chunk in split_sentences(text, max_len=200):
        result = engine.synthesize(chunk, language)
        sample_rate, model_id = result.sample_rate, result.model_id
        parts.extend([result.waveform, silence(sample_rate, 0.25)])

    wav = to_wav_bytes(np.concatenate(parts[:-1]), sample_rate)
    elapsed = time.perf_counter() - started
    duration = (len(wav) - 44) / 2 / sample_rate
    log.info("TTS %s/%s: %d caracteres em %.2fs (áudio de %.2fs)", engine.name, language, len(text), elapsed, duration)

    return Response(
        wav,
        mimetype="audio/wav",
        headers={
            "Content-Disposition": 'inline; filename="audio.wav"',
            "X-TTS-Engine": engine.name,
            "X-TTS-Model": model_id,
            "X-TTS-Elapsed-Seconds": f"{elapsed:.2f}",
            "X-Audio-Duration-Seconds": f"{duration:.2f}",
        },
    )
