"""Optional CPU encoder for question-to-question matching. No network or model code."""

import hashlib
from pathlib import Path

from app.core.config import REPO_ROOT

DEFAULT_DIR = REPO_ROOT.parent / ".neo-models" / "e5-small"
REVISION = "614241f622f53c4eeff9890bdc4f31cfecc418b3"
FILES = {
    "model.onnx": (
        "onnx/model_qint8_avx512_vnni.onnx",
        "dd476dd0c2514e9b9be83aeb3853fac0763e0bdf4a71645407587d77c48a2d88",
    ),
    "tokenizer.json": (
        "tokenizer.json",
        "0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39",
    ),
}


def verify(path: Path, digest: str) -> None:
    with path.open("rb") as file:
        if hashlib.file_digest(file, "sha256").hexdigest() != digest:
            raise ValueError(f"Unexpected checksum for {path.name}.")


class QuestionEncoder:
    """Multilingual E5 small. Keep its 384-D vectors separate from the hosted index."""

    def __init__(self, directory: Path = DEFAULT_DIR):
        import onnxruntime as ort
        from tokenizers import Tokenizer

        for name, (_, digest) in FILES.items():
            verify(directory / name, digest)
        self.tokenizer = Tokenizer.from_file(str(directory / "tokenizer.json"))
        self.tokenizer.enable_padding(pad_id=self.tokenizer.token_to_id("<pad>"), pad_token="<pad>")
        self.tokenizer.enable_truncation(max_length=128)
        options = ort.SessionOptions()
        options.intra_op_num_threads = 3
        self.session = ort.InferenceSession(
            str(directory / "model.onnx"), options, providers=["CPUExecutionProvider"]
        )

    def encode(self, questions: list[str]) -> list[list[float]]:
        from itertools import batched

        import numpy as np

        vectors = []
        for batch in batched(questions, 12):
            # Both sides are questions. E5 uses the same prefix for symmetric similarity.
            tokens = self.tokenizer.encode_batch(["query: " + q for q in batch])
            ids = np.array([x.ids for x in tokens], dtype=np.int64)
            mask = np.array([x.attention_mask for x in tokens], dtype=np.int64)
            (hidden,) = self.session.run(
                ["last_hidden_state"],
                {"input_ids": ids, "attention_mask": mask, "token_type_ids": np.zeros_like(ids)},
            )
            pooled = (hidden * mask[..., None]).sum(axis=1) / mask.sum(axis=1, keepdims=True)
            norms = np.linalg.norm(pooled, axis=1, keepdims=True)
            if not np.all(np.isfinite(norms) & (norms > 0)):
                raise ValueError("Invalid local question embedding.")
            vectors.extend((pooled / norms).tolist())
        return vectors
