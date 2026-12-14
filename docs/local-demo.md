# Run NEO locally

## On the prepared Windows laptop

1. Double-click [Start-NEO-Demo.cmd](../Start-NEO-Demo.cmd) in the repository root.
   The launcher looks for `nct_chatbot_knowledge.csv` at the root of the same drive.
   Drag a different private FAQ CSV onto the launcher to use it instead.
2. Open [the local page](http://127.0.0.1:8765/) if it did not open automatically.
   Look for **Offline demo**. The server accepts connections on this computer only.
3. Ask “When was the club established?” and expand the source with a click or Enter.
   Try “Làm sao để tham gia NCT?” and “Which campus does the club operate on?”
   Choose a suggested question if the bot asks for clarification.
4. Ask “Which room is the next meeting in?” and check that no room is invented.
   Press Ctrl+C in the server window to finish. Reload the page to clear the conversation.

The demo searches the original English and Vietnamese questions and returns the stored
answer for the requested language. It does not generate new prose, follow references across
turns or look up a missing board roster. It omits admin and feedback controls. Anyone who
can use the local page can read matched entries. Use a reviewed copy for a public presentation.

## On another machine

Install Python 3.12 or later, uv and Bun. From the repository root, run the following
one-time setup with network access. The model download is about 135 MB. The application
checks two SHA-256 digests before loading the model. It never executes repository code
from the model publisher.

```powershell
cd frontend
bun install --frozen-lockfile
bun run build
cd ../backend
uv sync --locked --extra local-search
uv run --extra local-search python -m scripts.fetch_local_model
```

From `backend`, replace the example path with the private file on your machine.

```powershell
uv run --offline --extra local-search python -m scripts.demo "D:/nct_chatbot_knowledge.csv" --open
```

The launcher expects the existing backend virtual environment and the built frontend.
If another setup removes the optional dependencies, repeat the sync with the extra.
Rebuild the frontend after interface changes. The model files live in
`.neo-models/e5-small` beside the repository, and the question index stays in memory.

## Why this works for the brochure

- The [Sentence Transformers search guide](https://www.sbert.net/examples/sentence_transformer/applications/semantic-search/README.html)
  describes matching questions of similar length. The demo compares the visitor's
  question against FAQ questions, then reads the corresponding answer.
- The [multilingual E5 model card](https://huggingface.co/intfloat/multilingual-e5-small)
  describes prefixing, masked pooling and normalization. The CPU encoder uses the
  [publisher's quantized ONNX model](https://huggingface.co/intfloat/multilingual-e5-small/tree/614241f622f53c4eeff9890bdc4f31cfecc418b3/onnx).
  Its 384-dimensional vectors are private to the demo. The hosted index uses 1,536 dimensions.
- Similarity alone gave irrelevant matches. The implementation checks topic overlap,
  the gap to competing FAQ pairs and whether the question asks for unsupported details.
  Scores are ranking signals, not probabilities. Close matches can present a choice.
- The [OWASP RAG guidance](https://cheatsheetseries.owasp.org/cheatsheets/RAG_Security_Cheat_Sheet.html)
  informed the source checks. The server supplies the matched row, and the browser uses
  a [native disclosure control](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/details).
  No public CSV download, storage token or invented brochure URL is needed.

## Local validation

These developer-written checks refer to the Sem C 2026 FAQ IDs. They are separate from
the [team QA set](../eval/README.md). Run from `backend` on the prepared laptop.

```powershell
.\.venv\Scripts\python.exe -m scripts.benchmark_faq "D:/nct_chatbot_knowledge.csv"
.\.venv\Scripts\python.exe -m scripts.benchmark_faq "D:/nct_chatbot_knowledge.csv" --probes ../eval/local_faq_validation.jsonl
.\.venv\Scripts\python.exe -m scripts.benchmark_faq "D:/nct_chatbot_knowledge.csv" --probes ../eval/local_faq_holdout.jsonl
```

The first two sets were used for tuning. The last set was held back for direct-answer
testing. Related questions were added after its first run. A follow-up counts only if
selecting a proposed question actually returns the expected source in the right language.

| Local checks | Correct direct source | Wrong direct source | Unsupported without a direct answer |
| --- | ---: | ---: | ---: |
| Development | 40/40 | 0 | 20/20 |
| Additional tuning | 30/30 | 0 | 15/15 |
| Held back for direct answers | 16/24 | 0 | 10/10 |

Seven of the eight missed questions offered a correct follow-up. The broad question
“What does the club do for its members?” still needed rephrasing. Five unsupported questions
also showed related questions. None received a direct factual answer. These checks measure
source selection and abstention on this dataset. They do not validate every club fact,
estimate real visitor accuracy or test generated OpenRouter replies.

## Before the hosted demo

1. Configure the server's ignored environment using the free-model settings. Run the
   [synthetic provider check](rag.md) before sending any club material.
2. Confirm which rows may be disclosed to model providers and which database is approved
   for testing. The [free NVIDIA endpoint](https://openrouter.ai/nvidia/nemotron-3.5-embed-1b:free)
   warns against personal and confidential inputs. Exclude those even from test uploads.
3. Coordinate the admin dependency with the API owner. Index approved rows and verify the
   counts, citations, rate limit and failure behavior on the test instance.
4. Run the team's independent questions and review each answer against its evidence.
   Keep the offline demo available if the provider quota runs out.
