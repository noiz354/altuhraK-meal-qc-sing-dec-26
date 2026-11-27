"""Pola B — State machine batch lifecycle."""
from __future__ import annotations

from typing import Dict, Set

TRANSITIONS: Dict[str, Set[str]] = {
    "dikirim": {"diterima", "tidak_diterima"},
    "diterima": {"dihitung"},
    "dihitung": {"dibalikkan"},
    "tidak_diterima": {"dikirim"},
    "dibalikkan": set(),
}

class InvalidTransition(Exception):
    pass

class BatchStateMachine:
    def can(self, frm: str, to: str) -> bool:
        return to in TRANSITIONS.get(frm, set())

    def check(self, frm: str, to: str) -> str:
        if not self.can(frm, to):
            raise InvalidTransition(f"{frm} -> {to} tidak sah")
        return to
