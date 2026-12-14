# Admin API

All routes are under `/api/admin` and need a signed-in Supabase user who is listed in `public.admins`.
Interactive docs: run the backend and open http://localhost:8000/docs.

## Authentication

The admin UI signs in with supabase-js using the **publishable (anon) key**, then sends the session's
access token to the backend on every request:

```ts
const { data } = await supabase.auth.signInWithPassword({ email, password });
await fetch("/api/admin/me", {
  headers: { Authorization: `Bearer ${data.session.access_token}` },
});
```

| Status | Meaning |
| --- | --- |
| 401 | No token, or the token is invalid / expired: send the user back to the login page |
| 403 | Signed in, but not an admin |

Admins are created with `backend/scripts/add_admins.py` (see the script's docstring).

## Endpoints

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| GET | `/me` | | `{id, email, full_name}` |
| GET | `/documents?category=eb` | category optional | `Document[]`, newest first |
| POST | `/documents` | multipart: `title`, `category`, `file`, `source_url` (optional) | `201 Document` |
| GET | `/documents/{id}` | | `Document` |
| PATCH | `/documents/{id}` | JSON: any of `title`, `category`, `source_url` (`null` clears it) | `Document` |
| PUT | `/documents/{id}/file` | multipart: `file` | `Document` (old chunks removed, file re-ingested) |
| GET | `/documents/{id}/file` | | `{url, expires_in}`: download link valid for 5 minutes |
| DELETE | `/documents/{id}` | | `204`, also deletes its chunks and stored file |

`Document`:

```json
{
  "id": "uuid",
  "title": "EB 2026",
  "category": "eb",
  "source_path": "uuid/eb.md",
  "source_url": "https://...",
  "created_by": "admin uuid",
  "created_at": "2026-12-11T12:11:31Z",
  "updated_at": "2026-12-11T12:11:31Z",
  "chunk_count": 0
}
```

- `category` is one of `about`, `history`, `eb`, `departments`, `projects`, `events`, `joining`.
- Files: `.pdf`, `.docx`, `.md`, `.txt`, at most 10 MB. Other types get `415`, bigger files `413`.
- **Updating the EB**: `PUT /documents/{id}/file` with the new EB file. The bot stops using the old
  EB passages as soon as the call returns.
- A failed first ingestion returns `502` and keeps the new document and file for retry
  with `PUT /documents/{id}/file`.
- Successful uploads return the number of indexed passages in `chunk_count`. Image-only PDFs need
  OCR first. A replacement stages a separate file and prepares every embedding before a
  bulk upsert. Parsing or embedding failure preserves the old file and searchable passages.
  Removing surplus passages and updating the file path are separate operations. A database
  interruption during those steps needs a retry and a check for stale passages or files.
  Avoid concurrent replacements of the same document.
