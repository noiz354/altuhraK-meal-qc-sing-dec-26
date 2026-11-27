"""Pola A — Offline sync queue."""
from __future__ import annotations

from collections import deque
from dataclasses import dataclass

BACKOFFS = [2, 10, 30]

@dataclass
class Entry:
    id: str
    method: str
    endpoint: str
    body: dict
    idempotency_key: str
    retry_count: int = 0
    status: str = "pending"

class Outbox:
    def __init__(self):
        self.q: "deque[Entry]" = deque()

    def enqueue(self, entry_id: str, method: str, endpoint: str, body: dict,
                idempotency_key: str = "") -> Entry:
        e = Entry(id=entry_id, method=method, endpoint=endpoint, body=body,
                  idempotency_key=idempotency_key or entry_id)
        self.q.append(e)
        return e

    def next_batch(self, n: int = 10):
        return list(self.q)[:n]

    def ack(self, entry_id: str):
        self.q = deque(e for e in self.q if e.id != entry_id)

    def bump(self, entry_id: str) -> int:
        for e in self.q:
            if e.id == entry_id:
                e.retry_count += 1
                delay = BACKOFFS[min(e.retry_count - 1, 2)]
                e.status = "pending"
                return delay
        return 0
