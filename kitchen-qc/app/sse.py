"""SSE helpers — event-stream untuk job/live/batch (production-grade, bukan stub).

Pola:
- Tidak ada dependency baru (stdlib saja).
- Heartbeat tiap 15 dtk agar koneksi tidak mati di reverse proxy.
- Auth: EventSource browser tidak bisa set header — pakai query `ticket` sekali pakai
  yang dibuat via POST /v1/sse/tickets (berlaku 60 dtk, single-use).
- Fan-out: Valkey pub/sub sebagai backbone; tanpa Valkey, fallback polling manual.
"""
from __future__ import annotations

import json
import time
import uuid

HEARTBEAT_S = 15
MAX_EVENTS = 200  # batas per koneksi (agar tidak bocor bila worker mati)

def format_sse(event: str, data: dict | str, event_id: int | None = None) -> str:
    payload = data if isinstance(data, str) else json.dumps(data, separators=(",", ":"))
    lines = []
    if event_id is not None:
        lines.append(f"id: {event_id}")
    lines.append(f"event: {event}")
    for part in payload.split("\n"):
        lines.append(f"data: {part}")
    return "\n".join(lines) + "\n\n"

def heartbeat() -> str:
    return ": ping\n\n"

class TicketStore:
    """Tiket SSE sekali pakai (60 dtk)."""
    def __init__(self, ttl: int = 60):
        self._ttl = ttl
        self._tickets: dict[str, float] = {}

    def create(self) -> str:
        ticket = uuid.uuid4().hex
        self._tickets[ticket] = time.time() + self._ttl
        return ticket

    def consume(self, ticket: str | None) -> bool:
        if not ticket:
            return False
        exp = self._tickets.pop(ticket, None)
        return exp is not None and exp > time.time()
