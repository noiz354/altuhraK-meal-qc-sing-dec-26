"""Orkestrasi ADK di atas gateway registry (tanpa jaringan).

LiteLlm hanya dibentuk (tanpa generate_content), FunctionTool hanya dicek
tipenya. Secret tidak pernah dilewatkan sebagai nilai — via env (P2).
"""
import os

import pytest

from app import agents, providers


def _row(**kw):
    row = {"name": "g", "kind": "google", "base_url": providers.GOOGLE_BASE_URL,
           "api_key_env": "TEST_ADK_KEY_X", "models": {"chat": "gemini-x"}}
    row.update(kw)
    return row


def test_adk_available_when_installed():
    assert agents.adk_available() is True


def test_model_for_registry_uses_openai_prefix_and_base():
    os.environ["TEST_ADK_KEY_X"] = "k"
    try:
        model = agents.model_for_registry(_row())
    finally:
        del os.environ["TEST_ADK_KEY_X"]
    assert model.model == "openai/gemini-x"
    assert model._additional_args["api_base"] == providers.GOOGLE_BASE_URL
    assert model._additional_args["api_key"] == "k"


def test_model_for_registry_rejects_missing_model_or_base():
    with pytest.raises(ValueError):
        agents.model_for_registry(_row(models={}))
    with pytest.raises(ValueError):
        agents.model_for_registry(_row(base_url=""))


def test_copilot_agent_exposes_search_tool():
    agent = agents.copilot_agent(search_fn=lambda docs, q, top_k=5: [])
    assert agent.name == "copilot_sop"
    assert len(agent.tools) == 1
    llm_agent = agent.as_llm_agent(_row())
    assert llm_agent.name == "copilot_sop"
    assert len(llm_agent.tools) == 1
