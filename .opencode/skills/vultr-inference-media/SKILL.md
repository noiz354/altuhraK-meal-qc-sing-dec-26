---
name: vultr-inference-media
description: >-
  Vultr Serverless Inference API — generative media domain: audio, images,
  videos, and music. Covers text-to-speech, speech transcription, lyric/speech
  alignment timestamping, image generation/editing (multipart), text-to-video
  and video-edit jobs with async polling (--wait) and MP4 download, and music
  generation with content/stream/timestamps downloads. Use when the caller
  wants to synthesize or transcribe audio, generate or edit images, create or
  edit videos, compose music, poll a job until it finishes, or download binary
  media (.mp3/.wav/.mp4/.png) via https://api.vultrinference.com/v1 with the
  VULTR_INFERENCE_API_KEY or KEY credential. Triggers: vultr tts, vultr stt,
  vultr audio, vultr images, vultr video, vultr music, vultr speech, vultr
  transcriptions, vultr alignments.
license: MIT
allowed-tools: bash
---

# Vultr Inference — Media (audio, images, videos, music)

Wraps the 25 media endpoints (25 of 48 across all skills). Sync endpoints
return JSON; binary outputs are written to disk with `-o`; async jobs (videos,
music) support `--wait` for poll-to-complete + download.

## Scripts

`python3 .opencode/skills/vultr-inference-media/scripts/media_ops.py <domain> <action> ...`
Shared client: `vultr-inference-core/scripts/vultr_api.py`. `--help` at every
level is authoritative.

## Audio (`media_ops.py audio ...`)

| Action | Command | Body | Notes |
|---|---|---|---|
| models | `audio models` | — | `{speech:[{id,price,...}]}` |
| voices | `audio voices --model <tts-model>` | — | **model parameter is required** (400 without); only TTS models. e.g. `qwen3-tts-12hz-1.7b` |
| speech | `audio speech --model <id> --input "text" [--voice v] [--format mp3] -o out.wav` | JSON | TTS. `response_format`: mp3/opus/flac/wav/pcm. Binary → always `-o` |
| transcribe | `audio transcribe --model whisper-large-v3-turbo audio.mp3 [--language en] [--prompt ...]` | MP | STT, file ≤ 25 MB. `--stream` relays `transcript.text.*` SSE |
| align | `audio align --model aligner-1 song.mp3 $'line1\n[Chorus]\nline2' [--mode lyrics] [--language en]` | MP | word/line timestamps. `[Label]` lines are not aligned. ≤ 12k chars text |

Speech streaming: `audio speech ... --stream` relays SSE. For a response as
audio bytes, always combine with `-o <file>`.

## Images (`media_ops.py images ...`)

| Action | Command | Notes |
|---|---|---|
| models | `images models` | image models list (minimax-h3, z-image-turbo...) |
| endpoints | `images endpoints <author> <slug>` | per-model endpoints |
| create | `images create --prompt "..." [--model z-image-turbo] [--data {...}]` | OpenRouter shape; default response `b64_json` |
| generate | `images generate --prompt "..." [--model ...]` | defaults `url` (presigned, 1 h) |
| edit | `images edit --prompt "add a hat" --image photo.png [--mask mask.png] [--model ...] [--size ...]` | multipart `image[]`; mask needs ≥1 image |

Image JSON common params: `size` (WxH or `1K`/`2K`/...), `n` (1–10),
`response_format` (url/b64_json), `output_format` (png/jpeg/webp),
`aspect_ratio`/`resolution`, `seed`, `background` (auto/opaque/transparent),
`upscale.fallback` (none/original). For edits sending multiple references keep
`image` ≤ model's reference count (minimax-h3: 9, qwen-image-2.1: 10) and the
mask in sync.

## Videos (`media_ops.py videos ...`) — async job model

| Action | Command | Notes |
|---|---|---|
| models | `videos models` | current: `minimax-h3` |
| create | `videos create --data '{"model":"minimax-h3","prompt":"..."}' [--wait 900] -o out.mp4` | **async**: 200/202 job |
| edit | `videos edit --data '{"model":"minimax-h3","prompt":"extend...","frame_images":[...]}' [--wait 900] -o out.mp4` | reference/frame-based edit |
| list | `videos list [--limit N] [--after x]` | — |
| get | `videos get <id>` | job status/progress/queue_position |
| delete | `videos delete <id>` | **destructive** — also cancels a running job |
| content | `videos content <id> -o out.mp4 [--index N]` | video/mp4; 409 if not finished |

**Job lifecycle**: POST returns a job payload
`{id, status, progress, polling_url, unsigned_urls, error?, error_code?}`.
Terminal statuses: `completed|failed|cancelled|expired`. `--wait <seconds>`
polls `GET /videos/{id}` every ~5 s, then downloads content. Without `--wait`,
you get the job JSON to poll manually. status cycle:
`pending -> queued -> in_progress -> completed` (or `failed`).

```bash
# fire-and-forget, then poll by hand
vultr_cli.py videos create --data '{"model":"minimax-h3","prompt":"a drone shot over a canyon"}' 
#     ^ use media_ops.py videos create (see above) — this is the same command
# auto poll + download
media_ops.py videos create --data '{"model":"minimax-h3","prompt":"a drone shot over a canyon","duration":8}' --wait 600 -o canyon.mp4
```

## Music (`media_ops.py music ...`) — async job model

| Action | Command | Notes |
|---|---|---|
| models | `music models` | e.g. `minimax-music3`, `music-ace-step` |
| create | `music create --data '{"model":"minimax-music3","prompt":"upbeat pop","lyrics":"..."}' [--wait 600] -o out.mp3` | async job |
| list | `music list [--limit N] [--after x]` | — |
| get | `music get <id>` | job + `stream_url`, `timestamps_stream_url` |
| delete | `music delete <id>` | **destructive**, cancels job |
| content | `music content <id> -o out.wav [--index N]` | audio/mpeg\|wav\|flac\|ogg\|aac\|pcm |
| stream | `music stream <id> -o out.wav [--index N]` | audio/wav |
| timestamps | `music timestamps <id> [--stream | -o file]` | SSE timestamps (needs `timestamps:true` at create) |

Music quality cues: `quality` (`turbo`/`standard`/`max`/`auto` per model),
`instrumental:true` for no vocals, `write:true` + `reference_audio` for
rearrangement, `regions` for section control, `bpm`/`key`/`time_signature`,
`format` via `response_format`.

**Model quirks (verified live):**
- `minimax-music3` requires `lyrics` and **refuses `instrumental: true` with a
  400** (songs with vocals only). `prompt` is the style caption (≤ 6000 chars)
  with optional `[Intro]`/`[Verse]`/`[Chorus]`/... section tags on their own lines.
- `ace-step-1.5` accepts a bare `prompt`; omitting `lyrics` makes an
  instrumental (10 s to 10 min, 48 kHz stereo, `quality` turbo/hifi).
- Billing: per second of audio produced, only when the job completes; failed
  jobs are not billed. `GET /v1/usage` does not break out music spend — verify
  with the job's `usage` field instead.

```bash
# instrumental 30s loop with autopoll & download:
media_ops.py music create --data '{"model":"minimax-music3","instrumental":true,"prompt":"lofi chill loop","duration":30}' --wait 600 -o lofi_loop.mp3
```

## Async job rules (shared by videos/music)

1. Always expect JSON job object from create (200 or 202), not media bytes.
2. Terminal = `completed|failed|cancelled|expired`; on `failed` read
   `error`/`error_code`, on `expired` outputs were deleted — re-create.
3. `--wait <s>` = poll budget; default interval 5 s. Jobs can run minutes.
4. Webhook alternative: pass `callback_url` (https, public) in the job payload
   to be called once (see core skill's webhook verify section).
5. Multi-resource jobs have `unsigned_urls` / `outputs` with per-index URLs:
   use `--index`. **Verified live:** current models (`minimax-h3`, both music
   models) always produce exactly one output (`output.count: 1`,
   `unsigned_urls` length 1 at `index=0`); `outputs.max_n == 1` and `best_of`
   still returns a single output. An out-of-range `--index` fails with a clean
   404 (`"has no output at index N"`), never a crash. The multi-output path is
   wired and download-tested, but unreachable until a model supports `n > 1`.

## SMOKE TESTS (read-only, cheap)

```bash
media_ops.py audio models
media_ops.py images models
media_ops.py videos models
media_ops.py music models
media_ops.py audio voices --model qwen3-tts-12hz-1.7b
```

## Do / Don't

- **Do** verify model availability with `models` subcommands before creating jobs.
- **Do** always give `-o` for binary endpoints — scripts refuse to dump binary to stdout.
- **Do** prefer `--wait` for interactive calls, `callback_url` webhooks for background pipelines.
- **Don't** delete a job that is still being used; deletion cancels running jobs.
- **Don't** upload >32 MB bodies, and keep images under the model's per-image limits.