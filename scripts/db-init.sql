-- Inisialisasi Postgres untuk Meal QC (target P2 di 00-CONSTITUTION.md).
-- Dijalankan otomatis oleh image pgvector saat volume masih kosong.

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Skema terpisah untuk Supabase Auth (GoTrue) — profil "auth" di docker-compose.
CREATE SCHEMA IF NOT EXISTS auth;

-- Role aplikai: mealqc_app (read/write minimal) dan mealqc_readonly (read-only).
-- Password diisi dari env saat deploy; untuk lokal pakai konstanta di bawah.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mealqc_app') THEN
        CREATE ROLE mealqc_app LOGIN PASSWORD 'mealqc-app-local-only';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mealqc_readonly') THEN
        CREATE ROLE mealqc_readonly LOGIN PASSWORD 'mealqc-readonly-local-only';
    END IF;
END
$$;

-- Grant dasar: aplikasi bisa INSERT/UPDATE/SELECT/DELETE di public.
GRANT CONNECT ON DATABASE mealqc TO mealqc_app, mealqc_readonly;
GRANT USAGE ON SCHEMA public TO mealqc_app, mealqc_readonly;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO mealqc_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO mealqc_readonly;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO mealqc_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO mealqc_readonly;
-- Audit append-only: revoke UPDATE/DELETE untuk kedua role (tetap dibatasi trigger).
REVOKE UPDATE, DELETE ON audit_logs FROM mealqc_app, mealqc_readonly;

-- Cermin tabel dari kitchen-qc/app/store.py (SQLite). Postgres = target, SQLite
-- masih sumber kebenaran sampai ADR-0004 diputuskan.
CREATE TABLE IF NOT EXISTS qc_records (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    verdict       text NOT NULL,
    confidence    double precision NOT NULL,
    evidence      jsonb NOT NULL DEFAULT '[]'::jsonb,
    model         text NOT NULL,
    prompt_version text NOT NULL,
    gate          text NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now()
);

-- Hash chain: sama seperti store.py, tapi dijaga trigger supaya tidak bisa
-- di-UPDATE/DELETE dari aplikasi.
CREATE TABLE IF NOT EXISTS audit_logs (
    seq        bigserial PRIMARY KEY,
    record_id  text NOT NULL,
    event      text NOT NULL,
    prev_hash  text NOT NULL,
    row_hash   text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION audit_logs_immutable() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs bersifat append-only (baris %)', OLD.seq;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS audit_logs_no_update ON audit_logs;
CREATE TRIGGER audit_logs_no_update
    BEFORE UPDATE OR DELETE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION audit_logs_immutable();

-- Tabel vektor untuk RAG SOP/halal (m2_rag). Dimensi 1536 (RAG_VECTOR_DIM,
-- default OpenAI text-embedding-3-small); qwen3-embedding-4b 2560 tidak dipakai
-- karena > 2000 dimensi untuk HNSW. Lihat ADR-0009.
CREATE TABLE IF NOT EXISTS sop_chunks (
    id         bigserial PRIMARY KEY,
    doc_id     text NOT NULL,
    chunk_no   int NOT NULL,
    content    text NOT NULL,
    embedding  vector(1536),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (doc_id, chunk_no)
);

CREATE INDEX IF NOT EXISTS sop_chunks_embedding_idx
    ON sop_chunks USING hnsw (embedding vector_cosine_ops);
