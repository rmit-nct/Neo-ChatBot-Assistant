from unittest.mock import Mock

from fastapi.testclient import TestClient

from scripts import demo


def test_built_demo_is_loopback_only_and_does_not_serve_private_files(tmp_path, monkeypatch):
    dist = tmp_path / "frontend/dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "branding").mkdir()
    (dist / "branding" / "logo.svg").write_text("<svg/>")
    (dist / "index.html").write_text("<html><head></head><script></script></html>")
    private = tmp_path / "facts.csv"
    private.write_text(
        "id,category,language,question,answer,source\n"
        "001-en,about,en,What is the name?,Demo,Guide\n"
        "001-vi,about,vi,Tên là gì?,Demo,Guide\n",
        encoding="utf-8",
    )
    encoder = Mock()
    encoder.encode.return_value = [[1.0], [1.0]]
    monkeypatch.setattr(demo, "QuestionEncoder", lambda: encoder)
    monkeypatch.setattr(demo, "REPO_ROOT", tmp_path)
    with TestClient(demo.local_app(private), base_url="http://127.0.0.1") as client:
        home = client.get("/")
        assert 'content="local-faq"' in home.text
        assert 'nonce="' in home.text
        assert "connect-src 'self'" in home.headers["content-security-policy"]
        assert "What is the name?" not in home.text
        assert client.get("/branding/logo.svg").text == "<svg/>"
        for path in ("/facts.csv", "/api/admin/documents", "/.env"):
            assert client.get(path).status_code == 404
        response = client.post("/api/chat", json={"question": "What is the name?"})
        assert response.headers["cache-control"] == "no-store"
        assert response.json()["answer"] == "Demo"
