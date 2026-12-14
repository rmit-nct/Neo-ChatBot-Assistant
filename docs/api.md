# NEO API contract · Gantt 2.3

Use the backend's `/docs` for the routes on the running branch. Examples below use fictional
data. This contract distinguishes working routes from interfaces that the team still needs to wire.

## Visitor chat

`POST /api/chat` accepts JSON without a login. Send a nonblank question of up to 1,000 characters.
Optional history contains recent `user` and `assistant` messages from the browser session.
Only recent turns are used for context. History is never evidence for a club fact.
Optional `language` accepts `en` or `vi` to request an answer in that language. If omitted,
the server estimates the language from the question and defaults to English when uncertain.

```json
{"question":"What is the example project?","history":[]}
```

A supported answer returns HTTP 200 and at least one citation. Only the backend supplies source
metadata from retrieved chunks. The frontend can link a non-null URL and show plain text otherwise.
An optional `excerpt` on a citation lets the reader expand a matching FAQ in place.
The offline demo always includes the matched entry. Hosted previews require explicit opt-in
and apply only to recognized FAQ sections without a URL. Never send excerpts back as history.

In the private demo, a low-confidence response can include `suggestions`, an array of
up to two related questions. A selection starts a new question. No source is attributed
until the visitor receives an answer. The demo omits admin and feedback routes.

```json
{
  "answer": "It is a student demo.",
  "citations": [{
    "document_id": "620044e4-a880-4d8b-9154-3d84e8dbaa11",
    "title": "Example brochure",
    "section": "Projects",
    "url": "https://example.org/brochure"
  }]
}
```

- Missing evidence and off-topic questions return 200 with an explanatory answer and
  `citations: []`. The former directs visitors to NCT. The latter declines the request.
- Invalid input returns 422. Rate-limited requests return 429 with a `Retry-After` header in
  seconds. A missing provider configuration or failed upstream request returns 503.
- Store only the conversation in browser state. Do not send admin credentials, server keys
  or the contents of an entire browser session with a question.

## Visitor feedback

`POST /api/feedback` accepts anonymous JSON. `question` and `answer` are required. `helpful`
is a nullable boolean, `flagged` defaults to false and `comment` is optional (max 1,000 characters).

```json
{"question":"What is the example project?","answer":"It is a demo.","helpful":false,"flagged":true}
```

Expected response is 202 with `{"status":"accepted"}`. At the design checkpoint the route
acknowledges requests without persisting them. Do not attach visitor identity or an IP address.

## Admin knowledge base

The admin branch (`feat/admin-auth`, task 3.4) defines the following routes under
`/api/admin`. Use a Supabase user access token as a Bearer credential. Missing or invalid
credentials return 401 and a signed-in user outside the admin list gets 403.

| Method and path | Request | Result |
| --- | --- | --- |
| GET /me | None | Admin ID, email and full name |
| GET /documents | Optional category query | Documents with chunk counts |
| POST /documents | Multipart title, category, file, optional source_url | 201 with document |
| GET /documents/{id} | None | Document or 404 |
| PATCH /documents/{id} | JSON title, category and/or source_url | Updated metadata |
| PUT /documents/{id}/file | Multipart file | Re-indexed document |
| GET /documents/{id}/file | None | Short-lived admin download link |
| DELETE /documents/{id} | None | 204 |

Use lowercase `about`, `history`, `eb`, `departments`, `projects`, `events` or `joining`.
Upload PDF, DOCX, Markdown or plain text up to 10 MB. Invalid file types return 415,
oversized files 413, and ingestion failures 502. Keep the private storage path and signed
admin links out of public citations. Use an approved public `source_url`.
The [admin contract](https://github.com/rmit-nct/Neo-ChatBot-Assistant/blob/574c6cd0074990773faa50467ab45ffe62bdb51d/docs/api-admin.md) lists multipart fields, response types and retry
behavior. A chat citation refers to a document and section, never a storage object.

## Dashboard and moderation proposals

These are frontend expectations for task 3.5, pending agreement with the API owner.
The backend does not yet implement them at this checkpoint.

| Method and path under /api/admin | Request and response |
| --- | --- |
| GET /flags | List of feedback flags with ID, question, answer, time and status |
| PATCH /flags/{id} | Send `{"status":"resolved"}` and return the updated flag |
| GET /stats?range=7 | Daily counts, topic counts and frequently flagged answers for the last 7 days |
| GET /settings/rate-limit | Current `questions` and `perMinutes` |
| PUT /settings/rate-limit | Save positive integer limits and return the new settings |

Before integration, align the UI's uppercase `EB` with `eb`, replace its document POST/PUT
updates with the PATCH and PUT-file routes above, and map snake_case document fields to
the UI. The UI expects separate EB term routes, while the admin branch uses an EB document.
The dashboard needs anonymous aggregate counters, since feedback alone omits unrated turns.

### Proposed dashboard payloads

These examples follow the [admin UI types](../frontend/src/lib/types.ts). Use JSON
and require the same admin authorization as the document endpoints.

For `GET /api/admin/stats?range=7`, the UI consumes arrays of dates, topics and flags.

```json
{
  "perDay": [{"date":"2026-12-12","count":3}],
  "topics": [{"category":"joining","count":3}],
  "topFlagged": [{"flagId":"f1","question":"Example?","documentTitle":"Guide","flagCount":1}]
}
```

`GET /api/admin/flags` returns an array of the following objects. Resolving a flag
returns the updated object. Status is either `open` or `resolved`.

```json
{
  "id":"f1","question":"Example?","answer":"A sample.","comment":null,
  "documentId":"d1","documentTitle":"Guide","section":"Intro","flagCount":1,
  "status":"open","flaggedAt":"2026-12-12T08:30:00Z"
}
```

The current feedback payload has no source identifier. Agree on an optional citation
reference before attributing flags to documents. Do not infer a source from answer text.

Both rate-limit routes use `{"questions":20,"perMinutes":10}`. The UI uses minutes
and the current backend environment uses seconds. The API owner should reject
nonpositive limits and invalid ranges with 422 and return 404 for a missing flag.
