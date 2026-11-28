"""Orkestrasi agen (Google ADK) di atas gateway provider terdaftar.

Bukan jalur inferensi baru: ADK hanya mengatur *urutan pemanggilan tool*.
Setiap tool memakai adapter gateway yang resolve dari registry
(``providers.resolve``), sehingga ganti provider di Admin langsung berlaku
tanpa restart dan tanpa menyimpan secret baru (P1, P2).

Tanpa ADK terpasang modul ini menolak dipakai secara eksplisit
(``AdkUnavailable``) — pemanggil wajib fail-open ke jalur sinkron lama.
"""
from __future__ import annotations

from dataclasses import dataclass, field


class AdkUnavailable(RuntimeError):
    """google-adk (atau litellm untuk LiteLlm) belum terpasang."""


try:
    from google.adk.agents import LlmAgent
    from google.adk.models.lite_llm import LiteLlm
    from google.adk.tools import FunctionTool

    _ADK_OK = True
except Exception:  # pragma: no cover — ADK opsional
    LlmAgent = None  # type: ignore[assignment]
    LiteLlm = None  # type: ignore[assignment]
    FunctionTool = None  # type: ignore[assignment]
    _ADK_OK = False


def adk_available() -> bool:
    """True bila google-adk + LiteLlm dapat diimpor."""
    return _ADK_OK


def model_for_registry(row: dict, model: str = "") -> object:
    """Bangun model LiteLlm dari baris provider registry.

    ``openai/<model>`` + ``api_base``/``api_key`` = satu jalur untuk semua
    kind (Google lewat endpoint kompatibel-OpenAI resminya). Secret diambil
    dari env lewat ``providers.api_key_for`` — tidak pernah dari parameter.
    """
    if not _ADK_OK:
        raise AdkUnavailable("pasang google-adk[extensions]+litellm dulu")
    from app import providers as _providers

    chosen = model or (row.get("models") or {}).get("chat", "")
    if not chosen:
        raise ValueError("provider_tanpa_model_chat")
    base = str(row.get("base_url") or "").rstrip("/")
    if not base:
        raise ValueError("base_url_kosong")
    return LiteLlm(model=f"openai/{chosen}", api_base=base,
                   api_key=_providers.api_key_for(row))


@dataclass
class RegistryAgent:
    """Satu agen chat + tool yang modelnya dari provider terdaftar."""

    name: str = "registry-assistant"
    instruction: str = ("Jawab singkat dari konteks tool. "
                        "Tanpa konteks tool, jawab tidak ditemukan di SOP.")
    tools: list = field(default_factory=list)
    model: object | None = None

    def as_llm_agent(self, row: dict, model: str = "") -> object:
        """Bentuk LlmAgent ADK siap di-run via Runner."""
        if not _ADK_OK:
            raise AdkUnavailable("pasang google-adk[extensions]+litellm dulu")
        return LlmAgent(name=self.name, instruction=self.instruction,
                        model=model_for_registry(row, model) if self.model is None else self.model,
                        tools=self.tools)


def copilot_agent(search_fn=None) -> RegistryAgent:
    """Agen copilot SOP: satu tool ``search_sop`` (BM25/store)."""
    from app.sop.retriever import search as _search

    def search_sop(query: str, top_k: int = 5) -> str:
        rows = (search_fn or _search)([], query, top_k=top_k)
        return "\n".join(f"- {getattr(r, 'text', r)}" for r in rows) or "tidak ditemukan di SOP"

    tool = FunctionTool(search_sop) if _ADK_OK else search_sop
    return RegistryAgent(name="copilot_sop", tools=[tool])
