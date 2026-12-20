"""Erros de domínio com código HTTP e mensagem amigável."""


class TTSError(Exception):
    status_code = 500
    code = "tts_error"

    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class BadRequest(TTSError):
    status_code = 400
    code = "bad_request"


class UnsupportedLanguage(TTSError):
    status_code = 422
    code = "unsupported_language"


class EngineUnavailable(TTSError):
    status_code = 503
    code = "engine_unavailable"
