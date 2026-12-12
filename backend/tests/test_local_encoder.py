import hashlib
from io import BytesIO

import pytest

from scripts import fetch_local_model


def test_download_verified_and_reused(tmp_path, monkeypatch):
    calls = []
    data = b"sample"
    files = {"test": ("example", hashlib.sha256(data).hexdigest())}

    def download(url, **kwargs):
        calls.append(url)
        return BytesIO(data)

    monkeypatch.setattr(fetch_local_model, "FILES", files)
    monkeypatch.setattr(fetch_local_model, "urlopen", download)
    fetch_local_model.fetch(tmp_path)
    fetch_local_model.fetch(tmp_path)
    assert len(calls) == 1
    assert fetch_local_model.REVISION in calls[0]
    (tmp_path / "test").write_bytes(b"changed")
    with pytest.raises(ValueError, match="checksum"):
        fetch_local_model.fetch(tmp_path)


def test_bad_download_never_installed(tmp_path, monkeypatch):
    monkeypatch.setattr(fetch_local_model, "FILES", {"test": ("example", "invalid")})
    monkeypatch.setattr(fetch_local_model, "urlopen", lambda *a, **kw: BytesIO(b"bad"))
    with pytest.raises(ValueError, match="checksum"):
        fetch_local_model.fetch(tmp_path)
    assert not list(tmp_path.iterdir())
