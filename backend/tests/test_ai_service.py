import pytest
from fastapi import HTTPException

from app.config import settings
from app.services import ai_service

REAL_GENERATE_JSON = ai_service.generate_json  # the real function, saved before the fake AI replaces it


class Reply:
    def __init__(self, code, text='{"ok": true}'):
        self.status_code = code
        self._text = text

    def json(self):
        return {"candidates": [{"content": {"parts": [{"text": self._text}]}}], "error": {"message": "busy"}}


@pytest.fixture()
def gemini(monkeypatch):
    """Replaces the internet with a list of replies, and the waiting with nothing."""
    calls = {"urls": [], "sleeps": []}

    def install(*codes):
        replies = list(codes)

        def fake_post(url, **kwargs):
            calls["urls"].append(url)
            return Reply(replies.pop(0))

        monkeypatch.setattr(ai_service.httpx, "post", fake_post)

    monkeypatch.setattr(ai_service.time, "sleep", lambda seconds: calls["sleeps"].append(seconds))
    monkeypatch.setattr(settings, "gemini_fallback_model", "")
    calls["install"] = install
    return calls


def test_a_busy_model_is_retried_and_then_works(gemini):
    gemini["install"](503, 503, 200)
    assert REAL_GENERATE_JSON("hello") == {"ok": True}
    assert len(gemini["urls"]) == 3 and gemini["sleeps"] == [2, 4]


def test_the_backup_model_is_used_when_the_main_one_stays_busy(gemini, monkeypatch):
    monkeypatch.setattr(settings, "gemini_model", "test-model")
    monkeypatch.setattr(settings, "gemini_fallback_model", "backup-model")
    gemini["install"](503, 503, 503, 200)
    assert REAL_GENERATE_JSON("hello") == {"ok": True}
    assert "test-model" in gemini["urls"][0] and "backup-model" in gemini["urls"][3]


def test_a_model_that_stays_busy_gives_a_friendly_message(gemini):
    gemini["install"](503, 503, 503)
    with pytest.raises(HTTPException) as error:
        REAL_GENERATE_JSON("hello")
    assert error.value.status_code == 503 and "very busy" in error.value.detail


def test_rate_limits_and_other_errors_are_not_retried(gemini):
    gemini["install"](429)
    with pytest.raises(HTTPException) as error:
        REAL_GENERATE_JSON("hello")
    assert error.value.status_code == 429 and len(gemini["urls"]) == 1 and gemini["sleeps"] == []