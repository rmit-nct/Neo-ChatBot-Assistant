"""One-time optional download. Only pinned model files are requested. No CSV is read."""

import shutil
import time
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.error import URLError
from urllib.request import urlopen

from app.services.local_encoder import DEFAULT_DIR, FILES, REVISION, verify


def fetch(directory: Path = DEFAULT_DIR) -> None:
    directory.mkdir(parents=True, exist_ok=True)
    for name, (remote, sha256) in FILES.items():
        target = directory / name
        if not target.exists():
            url = (
                f"https://huggingface.co/intfloat/multilingual-e5-small/resolve/{REVISION}/{remote}"
            )
            with TemporaryDirectory(dir=directory) as tmp:
                staged = Path(tmp) / name
                for attempt in range(4):
                    try:
                        with urlopen(url, timeout=90) as response, staged.open("wb") as output:
                            shutil.copyfileobj(response, output)
                        break
                    except (ConnectionError, TimeoutError, URLError):
                        if attempt == 3:
                            raise
                        time.sleep(2**attempt)
                verify(staged, sha256)
                staged.rename(target)
        verify(target, sha256)
        print(f"Verified {name}")


if __name__ == "__main__":
    fetch()
