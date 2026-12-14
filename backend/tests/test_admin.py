import pytest
from fastapi.testclient import TestClient

from app.api.routes.admin import MAX_UPLOAD_BYTES, _safe_filename, get_ingestor
from app.main import app
from app.services.kb_store import get_store
from tests.fakes import ADMIN_ID, ADMIN_TOKEN, USER_TOKEN, FakeIngestor, FakeStore

AUTH = {"Authorization": f"Bearer {ADMIN_TOKEN}"}


@pytest.fixture
def store() -> FakeStore:
    return FakeStore()


@pytest.fixture
def ingestor(store: FakeStore) -> FakeIngestor:
    return FakeIngestor(store)


@pytest.fixture
def admin_client(store: FakeStore, ingestor: FakeIngestor):
    app.dependency_overrides[get_store] = lambda: store
    app.dependency_overrides[get_ingestor] = lambda: ingestor
    yield TestClient(app)
    app.dependency_overrides.clear()


def upload(client, *, title="EB 2026", category="eb", name="eb.md", data=b"# EB\nPresident: A"):
    return client.post(
        "/api/admin/documents",
        headers=AUTH,
        data={"title": title, "category": category, "source_url": "https://nct.example/eb"},
        files={"file": (name, data, "text/markdown")},
    )


# --- auth ------------------------------------------------------------------------------------


def test_missing_token_is_401(admin_client):
    assert admin_client.get("/api/admin/me").status_code == 401


def test_invalid_token_is_401(admin_client):
    response = admin_client.get("/api/admin/me", headers={"Authorization": "Bearer nope"})
    assert response.status_code == 401


def test_signed_in_non_admin_is_403(admin_client):
    response = admin_client.get(
        "/api/admin/documents", headers={"Authorization": f"Bearer {USER_TOKEN}"}
    )
    assert response.status_code == 403


def test_me_returns_admin(admin_client):
    response = admin_client.get("/api/admin/me", headers=AUTH)
    assert response.status_code == 200
    assert response.json() == {
        "id": ADMIN_ID,
        "email": "admin@example.com",
        "full_name": "Test Admin",
    }


# --- create ----------------------------------------------------------------------------------


def test_create_document_stores_file_and_ingests(admin_client, store, ingestor):
    response = upload(admin_client)
    assert response.status_code == 201
    doc = response.json()
    assert doc["title"] == "EB 2026"
    assert doc["category"] == "eb"
    assert doc["created_by"] == ADMIN_ID
    assert doc["source_url"] == "https://nct.example/eb"
    assert doc["chunk_count"] == 3
    assert doc["source_path"] == f"{doc['id']}/eb.md"
    assert store.files[doc["source_path"]] == b"# EB\nPresident: A"
    assert ingestor.calls == [(doc["id"], "eb.md", b"# EB\nPresident: A")]


@pytest.mark.parametrize(
    ("kwargs", "code"),
    [
        ({"name": "virus.exe"}, 415),
        ({"data": b""}, 400),
        ({"data": b"x" * (MAX_UPLOAD_BYTES + 1)}, 413),
        ({"category": "gossip"}, 422),
        ({"title": ""}, 422),
    ],
)
def test_create_document_rejects_bad_input(admin_client, store, kwargs, code):
    assert upload(admin_client, **kwargs).status_code == code
    assert store.documents == {} and store.files == {}


def test_create_document_rejects_bad_url(admin_client):
    response = admin_client.post(
        "/api/admin/documents",
        headers=AUTH,
        data={"title": "t", "category": "about", "source_url": "not a url"},
        files={"file": ("a.txt", b"hi", "text/plain")},
    )
    assert response.status_code == 422


def test_ingestion_failure_keeps_document(admin_client, store, ingestor):
    ingestor.fail = True
    response = upload(admin_client)
    assert response.status_code == 502
    assert len(store.documents) == 1


# --- read / update ---------------------------------------------------------------------------


def test_list_filters_by_category(admin_client):
    upload(admin_client, title="EB", category="eb")
    upload(admin_client, title="History", category="history", name="h.txt")
    all_docs = admin_client.get("/api/admin/documents", headers=AUTH).json()
    eb_docs = admin_client.get("/api/admin/documents?category=eb", headers=AUTH).json()
    assert len(all_docs) == 2
    assert [d["title"] for d in eb_docs] == ["EB"]


def test_unknown_document_is_404(admin_client):
    missing = "/api/admin/documents/00000000-0000-0000-0000-000000000000"
    assert admin_client.get(missing, headers=AUTH).status_code == 404
    assert admin_client.get("/api/admin/documents/not-a-uuid", headers=AUTH).status_code == 422


def test_patch_updates_metadata(admin_client):
    doc_id = upload(admin_client).json()["id"]
    response = admin_client.patch(
        f"/api/admin/documents/{doc_id}",
        headers=AUTH,
        json={"title": "EB 2027", "source_url": None},
    )
    assert response.status_code == 200
    assert response.json()["title"] == "EB 2027"
    assert response.json()["source_url"] is None
    assert response.json()["category"] == "eb"


def test_patch_with_nothing_is_400(admin_client):
    doc_id = upload(admin_client).json()["id"]
    assert (
        admin_client.patch(f"/api/admin/documents/{doc_id}", headers=AUTH, json={}).status_code
        == 400
    )


# --- replace file (EB update) ----------------------------------------------------------------


@pytest.mark.parametrize("name", ["eb.md", "changed.md"])
def test_failed_replacement_preserves_old_file_and_index(admin_client, store, ingestor, name):
    doc = upload(admin_client).json()
    old_files = store.files.copy()
    ingestor.fail = True
    response = admin_client.put(
        f"/api/admin/documents/{doc['id']}/file",
        headers=AUTH,
        files={"file": (name, b"Replacement", "text/markdown")},
    )
    assert response.status_code == 502
    assert store.files == old_files
    assert store.documents[doc["id"]]["source_path"] == doc["source_path"]
    assert store.chunk_counts[doc["id"]] == doc["chunk_count"] > 0


def test_replace_file_reingests_and_removes_old_file(admin_client, store, ingestor):
    doc = upload(admin_client).json()
    store.chunk_counts[doc["id"]] = 7  # pretend the old version had 7 chunks
    response = admin_client.put(
        f"/api/admin/documents/{doc['id']}/file",
        headers=AUTH,
        files={"file": ("eb-2027.md", b"# EB\nPresident: B", "text/markdown")},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["source_path"] == f"{doc['id']}/eb-2027.md"
    assert body["chunk_count"] == 3
    assert doc["source_path"] not in store.files
    assert store.files[body["source_path"]] == b"# EB\nPresident: B"
    assert ingestor.calls[-1][1:] == ("eb-2027.md", b"# EB\nPresident: B")


# --- download / delete -----------------------------------------------------------------------


def test_download_link(admin_client):
    doc = upload(admin_client).json()
    response = admin_client.get(f"/api/admin/documents/{doc['id']}/file", headers=AUTH)
    assert response.status_code == 200
    assert doc["source_path"] in response.json()["url"]


def test_delete_removes_document_and_file(admin_client, store):
    doc = upload(admin_client).json()
    assert admin_client.delete(f"/api/admin/documents/{doc['id']}", headers=AUTH).status_code == 204
    assert store.documents == {} and store.files == {}
    assert admin_client.get(f"/api/admin/documents/{doc['id']}", headers=AUTH).status_code == 404


def test_safe_filename():
    assert _safe_filename("../../etc/passwd") == "passwd"
    assert _safe_filename("Ban điều hành 2026.PDF") == "Ban-i-u-h-nh-2026.pdf"
    assert _safe_filename(None) == "document"
