"""Per-process sliding window for anonymous chat. No raw IP or message storage."""

import math
from collections import OrderedDict, deque
from hashlib import blake2b
from secrets import token_bytes
from time import monotonic


class ChatLimiter:
    def __init__(self, requests: int, seconds: int, max_clients: int = 10_000):
        self.requests = requests
        self.seconds = seconds
        self.max_clients = max_clients
        self._key = token_bytes(32)
        self._clients: OrderedDict[bytes, deque[float]] = OrderedDict()

    def retry_after(self, host: str) -> int:
        """Consume one slot or return seconds to wait. Called on the app event loop."""
        now = monotonic()
        cutoff = now - self.seconds
        key = blake2b(host.encode(), key=self._key, digest_size=16).digest()
        # Clients are ordered by most recent accepted request.
        while self._clients and next(iter(self._clients.values()))[-1] <= cutoff:
            self._clients.popitem(last=False)
        if key not in self._clients and len(self._clients) >= self.max_clients:
            return math.ceil(next(iter(self._clients.values()))[-1] - cutoff)
        times = self._clients.setdefault(key, deque())
        while times and times[0] <= cutoff:
            times.popleft()
        if len(times) >= self.requests:
            return math.ceil(times[0] - cutoff)
        times.append(now)
        self._clients.move_to_end(key)
        return 0
