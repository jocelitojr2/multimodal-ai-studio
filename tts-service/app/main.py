"""Fábrica da aplicação Flask do serviço de síntese de áudio."""
from __future__ import annotations

import logging

from flask import Flask, jsonify
from werkzeug.exceptions import HTTPException

from .config import Settings, settings as default_settings
from .errors import TTSError
from .registry import EngineRegistry
from .routes import bp

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("tts-service")


def create_app(settings: Settings | None = None, registry: EngineRegistry | None = None) -> Flask:
    settings = settings or default_settings
    app = Flask(__name__)
    app.config["TTS_SETTINGS"] = settings
    app.config["MAX_CONTENT_LENGTH"] = 64 * 1024  # pedidos de texto são pequenos

    if settings.torch_threads > 0:
        import torch

        torch.set_num_threads(settings.torch_threads)

    app.extensions["tts_registry"] = registry or EngineRegistry.from_settings(settings)
    app.register_blueprint(bp)

    @app.errorhandler(TTSError)
    def handle_tts_error(err: TTSError):
        return jsonify(error=err.code, message=err.message), err.status_code

    @app.errorhandler(HTTPException)
    def handle_http_error(err: HTTPException):
        return jsonify(error="http_error", message=err.description), err.code

    @app.errorhandler(Exception)
    def handle_unexpected(err: Exception):
        log.exception("Falha inesperada na síntese")
        return jsonify(error="internal_error", message="Falha ao gerar o áudio. Veja os logs do tts-service."), 500

    return app


if __name__ == "__main__":
    # Execução local sem Gunicorn: python -m app.main
    create_app().run(host="0.0.0.0", port=5002)
