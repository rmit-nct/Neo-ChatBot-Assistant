import shutil
from uuid import uuid4

import pytest

from scripts.check_pgvector import RUNNER, local_vector, run_sql


def test_padding_only_accepts_the_test_encoder():
    with pytest.raises(ValueError):
        local_vector([0.0] * 1536)


@pytest.mark.skipif(
    not (RUNNER.parent / "node_modules/@electric-sql/pglite-pgvector").exists()
    or not shutil.which("node"),
    reason="Install the isolated Postgres test dependencies first.",
)
def test_sql_migration_and_cosine_search():
    uid = str(uuid4())
    first = local_vector([1.0, 0.0] + [0.0] * 382)
    second = local_vector([0.0, 1.0] + [0.0] * 382)
    doc = {"id": uid, "title": "Sample", "category": "events"}
    chunks = [
        {
            "document_id": uid,
            "chunk_index": i,
            "section": f"00{i}-en / test",
            "content": f"Test {i}",
            "embedding": v,
        }
        for i, v in enumerate([first, second])
    ]
    assert run_sql([doc], chunks, [second, first]) == [["001-en"], ["000-en"]]
