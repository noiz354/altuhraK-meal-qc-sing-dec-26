"""WorkerSettings untuk ARQ (Pola A).

Contoh:
    python -m arq app.workers.settings.WorkerSettings
"""
from __future__ import annotations

import os

from . import tasks

class WorkerSettings:
    functions = [
        tasks.vision_job,
        tasks.stt_extract_job,
        tasks.webhook_out_job,
        tasks.rag_embed_job,
        tasks.rag_retrieve_job,
        tasks.ocr_job,
        tasks.menu_plan_job,
        tasks.triage_job,
        tasks.push_send_job,
        tasks.compliance_job,
    ]
    funcs = functions
    cron_jobs: list = []
    max_jobs = 4
    job_timeout = 90
    keep_result = 3600
    retry_jobs = True
    max_tries = 3

from arq.connections import RedisSettings  # noqa: E402
redis_settings = RedisSettings(
    host=os.environ.get("VALKEY_HOST", "localhost"),
    port=int(os.environ.get("VALKEY_PORT", "6379")),
    database=int(os.environ.get("VALKEY_DB", "0")),
)
WorkerSettings.redis_settings = redis_settings
