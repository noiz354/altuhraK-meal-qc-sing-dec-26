"""Pola A — Offline sync queue."""
from __future__ import annotations

from collections import deque
from dataclasses import dataclass

BACKOFFS = [2, 10, 30]
# Batas antrean aktif; lewat ini mutasi masuk DLQ (AC-6). Shortcut: in-memory
# (single instance); upgrade bila butuh durable cross-process.
MAX_QUEUE = 100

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
    def __init__(self, max_queue: int = MAX_QUEUE, max_retries: int = 3):
        self.q: "deque[Entry]" = deque()
        self.dlq: list[Entry] = []
        self.max_queue = max_queue
        self.max_retries = max_retries

    def enqueue(self, entry_id: str, method: str, endpoint: str, body: dict,
                idempotency_key: str = "") -> Entry:
        e = Entry(id=entry_id, method=method, endpoint=endpoint, body=body,
                  idempotency_key=idempotency_key or entry_id)
        if len(self.q) >= self.max_queue:
            e.status = "dlq"
            self.dlq.append(e)
            return e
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
                if e.retry_count >= self.max_retries:
                    e.status = "dlq"
                    self.q = deque(x for x in self.q if x.id != entry_id)
                    self.dlq.append(e)
                    return 0
                return BACKOFFS[min(e.retry_count - 1, 2)]
        return 0
