#!/usr/bin/env python3
"""Vultr Inference — Media CLI: Audio (TTS/STT/alignments), Images, Videos, Music.

Async jobs (videos, music) support --wait to poll to a terminal state, and
binary outputs (.mp4/.mp3/.wav/.png) are saved with -o to a local directory.
Reads the API key from env/.env. Never prints it.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "vultr-inference-core" / "scripts"))
from vultr_api import (  # noqa: E402
    VultrApiError,
    add_data_arg,
    download,
    download_url,
    out_artifact,
    parse_data,
    poll_job,
    print_json,
    request,
    stream_lines,
)

MODEL_HINTS = {
    "audio": "whisper-large-v3-turbo (STT), aligner-1 (alignments), z-text-turbo+/other TTS voices",
    "images": "z-image-turbo (generate), minimax-h3 / qwen-image-2.1 (edit w/ references)",
    "videos": "minimax-h3 (text-to-video, image w/ frame_images)",
    "music": "minimax-music1, music-ace-step (see GET /music/models)",
}


# ---------------------------------------------------------------- audio
def cmd_audio(args):
    if args.action == "models":
        print_json(request("GET", "/audio/models"))
    elif args.action == "voices":
        model = args.model
        if not model:
            # 400 without a TTS model id — pick the first live speech model.
            data = request("GET", "/audio/models")
            speech = (data or {}).get("speech") or []
            if not speech:
                raise VultrApiError(0, {"error": {"message": "no speech models listed by /audio/models"}}, "/audio/models", "GET")
            model = speech[0]["id"]
            print(f"[audio] --model not given, using first TTS model: {model}", file=sys.stderr)
        print_json(request("GET", "/audio/voices", params={"model": model}))
    elif args.action == "speech":
        payload = {"model": args.model, "input": args.input}
        if args.voice:
            payload["voice"] = args.voice
        if args.format:
            payload["response_format"] = args.format
        if args.data:
            payload.update(parse_data(args.data))
        if args.stream:
            for line in stream_lines("/audio/speech", payload):
                print(line, flush=True)
            return
        buf = request("POST", "/audio/speech", json_body=payload)
        if isinstance(buf, bytes):
            out = args.output or str(Path(out_artifact()) / "speech.mp3")
            Path(out).write_bytes(buf)
            print_json({"saved": str(out), "bytes": len(buf)})
        else:
            print_json(buf)
    elif args.action == "transcribe":
        files = {"file": args.file}
        fields = {"model": args.model}
        if args.language:
            fields["language"] = args.language
        if args.prompt:
            fields["prompt"] = args.prompt
        if args.stream:
            fields["stream"] = True
            for line in stream_lines_relay("/audio/transcriptions", fields, files):
                print(line, flush=True)
            return
        print_json(request("POST", "/audio/transcriptions", multipart_fields=fields,
                           multipart_files=files))
    elif args.action == "align":
        fields = {"model": args.model, "text": args.text}
        if args.mode:
            fields["mode"] = args.mode
        if args.language:
            fields["language"] = args.language
        print_json(request("POST", "/audio/alignments", multipart_fields=fields,
                           multipart_files={"file": args.file}))


def stream_lines_relay(path, multipart_fields, multipart_files):
    """Multipart streaming (transcriptions SSE) — build + POST like request() but stream."""
    import io
    import mimetypes
    import urllib.request
    import uuid
    from vultr_api import API_BASE, api_key

    boundary = "----VultrBoundary" + uuid.uuid4().hex
    buf = io.BytesIO()
    for name, value in multipart_fields.items():
        buf.write(f"--{boundary}\r\nContent-Disposition: form-data; name=\"{name}\"\r\n\r\n".encode())
        buf.write(str(value).encode())
        buf.write(b"\r\n")
    for name, fp in multipart_files.items():
        fp = Path(fp)
        if not fp.is_file():
            raise SystemExit(f"file not found: {fp}")
        ctype = mimetypes.guess_type(fp.name)[0] or "application/octet-stream"
        buf.write(f"--{boundary}\r\nContent-Disposition: form-data; name=\"{name}\"; filename=\"{fp.name}\"\r\nContent-Type: {ctype}\r\n\r\n".encode())
        buf.write(fp.read_bytes())
        buf.write(b"\r\n")
    buf.write(f"--{boundary}--\r\n".encode())
    req = urllib.request.Request(
        f"{API_BASE}{path}", data=buf.getvalue(),
        headers={
            "Authorization": f"Bearer {api_key()}",
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "Accept": "text/event-stream",
        }, method="POST")
    with urllib.request.urlopen(req, timeout=600) as resp:
        for raw in resp:
            line = raw.decode("utf-8", errors="replace").rstrip()
            if line:
                yield line


# ---------------------------------------------------------------- images
def cmd_images(args):
    if args.action == "models":
        print_json(request("GET", "/images/models"))
    elif args.action == "endpoints":
        print_json(request("GET", f"/images/models/{args.author}/{args.slug}/endpoints"))
    elif args.action == "create":
        payload = parse_data(args.data) or {"prompt": args.prompt}
        if args.prompt:
            payload["prompt"] = args.prompt
        if args.model:
            payload["model"] = args.model
        if "prompt" not in payload:
            raise SystemExit("images create needs 'prompt' (--prompt or --data)")
        print_json(request("POST", "/images", json_body=payload))
    elif args.action == "generate":
        payload = parse_data(args.data) or {"prompt": args.prompt}
        if args.prompt:
            payload["prompt"] = args.prompt
        if args.model:
            payload["model"] = args.model
        if "prompt" not in payload:
            raise SystemExit("images generate needs 'prompt' (--prompt or --data)")
        print_json(request("POST", "/images/generations", json_body=payload))
    elif args.action == "edit":
        payload = parse_data(args.data) or {}
        prompt = args.prompt or payload.get("prompt")
        if not prompt:
            raise SystemExit("images edit needs --prompt")
        files = {"image[]": args.image}
        fields = {"prompt": prompt}
        if args.model:
            fields["model"] = args.model
        if args.mask:
            files["mask"] = args.mask
        if args.n:
            fields["n"] = args.n
        for k in ("size", "response_format", "output_format"):
            v = getattr(args, k)
            if v:
                fields[k] = v
        print_json(request("POST", "/images/edits", multipart_fields=fields, multipart_files=files))


# ---------------------------------------------------------------- videos
def cmd_videos(args):
    if args.action == "models":
        print_json(request("GET", "/videos/models"))
    elif args.action == "create":
        payload = parse_data(args.data)
        if payload is None:
            raise SystemExit("videos create requires --data JSON (model, prompt)")
        _maybe_save_media(args, "video", payload)
    elif args.action == "edit":
        payload = parse_data(args.data)
        if payload is None:
            raise SystemExit("videos edit requires --data JSON (model, prompt, input references)")
        _maybe_save_media(args, "video", payload, edit=True)
    elif args.action == "list":
        print_json(request("GET", "/videos", params={"limit": args.limit, "after": args.after}))
    elif args.action == "get":
        print_json(request("GET", f"/videos/{args.id}"))
    elif args.action == "delete":
        print_json(request("DELETE", f"/videos/{args.id}"))
    elif args.action == "content":
        resp = download(f"/videos/{args.id}/content", args.output,
                        params={"index": args.index} if args.index is not None else None)
        print_json(resp)


def _maybe_save_media(args, kind, payload, edit=False):
    """Create a job; if --wait, poll to complete then download content, else return the job."""
    path = f"/videos/edits" if edit else "/videos"
    job = request("POST", path, json_body=payload)
    print_json(job)
    job_id = job.get("id")
    if not args.wait or not job_id:
        return
    print(f"[{kind}] waiting for job {job_id} ...", file=sys.stderr)
    done = poll_job(lambda jid: request("GET", f"/videos/{jid}"), job_id,
                    timeout=args.wait, verbose=True)
    print(f"[{kind}] {done.get('status')}", file=sys.stderr)
    if not args.output:
        return
    try:
        resp = download(f"/videos/{job_id}/content", args.output)
        print_json(resp)
        return
    except VultrApiError as e:
        print(f"[{kind}] /content failed ({e.status or 'error'}); trying job URLs", file=sys.stderr)
    urls = done.get("unsigned_urls") or []
    _fallback_download(urls, args.output, kind, done)


def _fallback_download(urls, out, kind, done):
    """Download via job unsigned_urls/stream_url/urls when /content is unavailable."""
    if isinstance(urls, dict):
        candidates = [v for v in urls.values() if isinstance(v, str)]
    else:
        candidates = [u for u in (urls or []) if isinstance(u, str)]
    if not candidates:
        print_json({"job": {k: done.get(k) for k in ("output", "outputs", "stream_url", "unsigned_urls")},
                    "note": "no downloadable URL found; re-create or use webhook callback"})
        return
    for i, url in enumerate(candidates[:8]):
        suffix = out.with_suffix("").name if Path(out).suffix else ""
        target = str(Path(out).with_name(f"{Path(out).stem}{f'-{i}':s}{suffix and Path(out).suffix or ''}")) if len(candidates) > 1 else out
        try:
            print_json(download_url(url, target))
            return
        except VultrApiError as e:
            print(f"[{kind}] url {url[:60]}... failed ({e.status or 'error'}); next", file=sys.stderr)
    print_json({"job": done, "note": "all job URLs failed; outputs may need re-creation"})


# ---------------------------------------------------------------- music
def cmd_music(args):
    if args.action == "models":
        print_json(request("GET", "/music/models"))
    elif args.action == "create":
        payload = parse_data(args.data)
        if payload is None:
            raise SystemExit("music create requires --data JSON (model[, prompt, lyrics])")
        _maybe_music(args, payload)
    elif args.action == "list":
        print_json(request("GET", "/music", params={"limit": args.limit, "after": args.after}))
    elif args.action == "get":
        print_json(request("GET", f"/music/{args.id}"))
    elif args.action == "delete":
        print_json(request("DELETE", f"/music/{args.id}"))
    elif args.action == "content":
        resp = download(f"/music/{args.id}/content", args.output,
                        params={"index": args.index} if args.index is not None else None)
        print_json(resp)
    elif args.action == "stream":
        resp = download(f"/music/{args.id}/stream", args.output,
                        params={"index": args.index} if args.index is not None else None)
        print_json(resp)
    elif args.action == "timestamps":
        params = {"index": args.index} if args.index is not None else None
        if args.stream:
            # timestamps are SSE via stream_lines with GET path
            for line in stream_lines(f"/music/{args.id}/timestamps/stream", params=params):
                print(line, flush=True)
            return
        resp = download(f"/music/{args.id}/timestamps/stream", args.output, params=params)
        print_json(resp)


def _maybe_music(args, payload):
    job = request("POST", "/music", json_body=payload)
    print_json(job)
    job_id = job.get("id")
    if not args.wait or not job_id:
        return
    print(f"[music] waiting for job {job_id} ...", file=sys.stderr)
    done = poll_job(lambda jid: request("GET", f"/music/{jid}"), job_id,
                    timeout=args.wait, verbose=True)
    print(f"[music] {done.get('status')}", file=sys.stderr)
    if not args.output:
        return
    try:
        print_json(download(f"/music/{job_id}/content", args.output))
        return
    except VultrApiError as e:
        print(f"[music] /content failed ({e.status or 'error'}); trying stream/outputs", file=sys.stderr)
    output_urls = []
    for entry in (done.get("outputs") or []):
        if isinstance(entry, dict):
            u = entry.get("url") or entry.get("unsigned_url") or entry.get("stream_url")
            if u:
                output_urls.append(u)
    if done.get("stream_url"):
        output_urls.insert(0, done["stream_url"])
    output_urls += [u for u in (done.get("unsigned_urls") or []) if isinstance(u, str)]
    _fallback_download(output_urls, args.output, "music", done)


# ---------------------------------------------------------------- argparse
def arg_parser():
    p = argparse.ArgumentParser(prog="media_ops.py", description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="domain", required=True)

    a = sub.add_parser("audio", help="models | voices | speech | transcribe | align")
    aa = a.add_subparsers(dest="action", required=True)
    aa.add_parser("models", help="GET /audio/models").set_defaults(func=cmd_audio, action="models")
    _v = aa.add_parser("voices", help="GET /audio/voices (--model optional)")
    _v.add_argument("--model")
    _v.set_defaults(func=cmd_audio, action="voices")
    sp = aa.add_parser("speech", help="POST /audio/speech (TTS: model, input)")
    sp.add_argument("--model", required=True); sp.add_argument("--input", required=True)
    sp.add_argument("--voice"); sp.add_argument("--format", help="mp3|opus|flac|wav|pcm")
    sp.add_argument("--output", "-o"); sp.add_argument("--stream", action="store_true")
    add_data_arg(sp, "Extra TTS options (instructions, speed, ...)")
    sp.set_defaults(func=cmd_audio, action="speech")
    tr = aa.add_parser("transcribe", help="POST /audio/transcriptions (STT: model, file)")
    tr.add_argument("--model", required=True); tr.add_argument("file")
    tr.add_argument("--language"); tr.add_argument("--prompt"); tr.add_argument("--stream", action="store_true")
    tr.set_defaults(func=cmd_audio, action="transcribe")
    al = aa.add_parser("align", help="POST /audio/alignments (lyric/speech timestamps)")
    al.add_argument("--model", required=True); al.add_argument("file")
    al.add_argument("text"); al.add_argument("--mode", choices=["lyrics", "speech"])
    al.add_argument("--language")
    al.set_defaults(func=cmd_audio, action="align")

    i = sub.add_parser("images", help="models | endpoints | create | generate | edit")
    ia = i.add_subparsers(dest="action", required=True)
    ia.add_parser("models", help="GET /images/models").set_defaults(func=cmd_images, action="models")
    ep = ia.add_parser("endpoints", help="GET /images/models/{author}/{slug}/endpoints")
    ep.add_argument("author"); ep.add_argument("slug")
    ep.set_defaults(func=cmd_images, action="endpoints")
    cr = ia.add_parser("create", help="POST /images (OpenRouter defaults b64_json)")
    cr.add_argument("--prompt"); cr.add_argument("--model")
    add_data_arg(cr)
    cr.set_defaults(func=cmd_images, action="create")
    gn = ia.add_parser("generate", help="POST /images/generations (defaults url)")
    gn.add_argument("--prompt"); gn.add_argument("--model")
    add_data_arg(gn)
    gn.set_defaults(func=cmd_images, action="generate")
    ed = ia.add_parser("edit", help="POST /images/edits (multipart: prompt, image)")
    ed.add_argument("--prompt"); ed.add_argument("image", help="Image file path")
    ed.add_argument("--mask"); ed.add_argument("--model")
    ed.add_argument("--size"); ed.add_argument("--response-format"); ed.add_argument("--output-format")
    ed.add_argument("--n", type=int)
    add_data_arg(ed)
    ed.set_defaults(func=cmd_images, action="edit")

    vd = sub.add_parser("videos", help="models | create | edit | list | get | delete | content")
    va = vd.add_subparsers(dest="action", required=True)
    va.add_parser("models", help="GET /videos/models").set_defaults(func=cmd_videos, action="models")
    cr = va.add_parser("create", help="POST /videos (--data for payload, --wait to poll)")
    cr.add_argument("--wait", type=float, help="Seconds to poll the job before downloading")
    cr.add_argument("--output", "-o")
    add_data_arg(cr, 'Required: {"model"...} e.g. {"model":"minimax-h3","prompt":"..."}')
    cr.set_defaults(func=cmd_videos, action="create")
    ed = va.add_parser("edit", help="POST /videos/edits (--data payload)")
    ed.add_argument("--wait", type=float); ed.add_argument("--output", "-o")
    add_data_arg(ed)
    ed.set_defaults(func=cmd_videos, action="edit")
    ls = va.add_parser("list", help="GET /videos")
    ls.add_argument("--limit", type=int); ls.add_argument("--after")
    ls.set_defaults(func=cmd_videos, action="list")
    g = va.add_parser("get", help="GET /videos/{id}")
    g.add_argument("id"); g.set_defaults(func=cmd_videos, action="get")
    d = va.add_parser("delete", help="DELETE /videos/{id}")
    d.add_argument("id"); d.set_defaults(func=cmd_videos, action="delete")
    tc = va.add_parser("content", help="GET /videos/{id}/content (download mp4)")
    tc.add_argument("id"); tc.add_argument("--output", "-o"); tc.add_argument("--index", type=int)
    tc.set_defaults(func=cmd_videos, action="content")

    mu = sub.add_parser("music", help="models | create | list | get | delete | content | stream | timestamps")
    ma = mu.add_subparsers(dest="action", required=True)
    ma.add_parser("models", help="GET /music/models").set_defaults(func=cmd_music, action="models")
    cr = ma.add_parser("create", help="POST /music (--data payload, --wait to poll)")
    cr.add_argument("--wait", type=float); cr.add_argument("--output", "-o")
    add_data_arg(cr, 'Required: {"model"..."} e.g. {"model":"minimax-music1","prompt":"happy beat"}')
    cr.set_defaults(func=cmd_music, action="create")
    ls = ma.add_parser("list", help="GET /music")
    ls.add_argument("--limit", type=int); ls.add_argument("--after")
    ls.set_defaults(func=cmd_music, action="list")
    g = ma.add_parser("get", help="GET /music/{id}")
    g.add_argument("id"); g.set_defaults(func=cmd_music, action="get")
    d = ma.add_parser("delete", help="DELETE /music/{id}")
    d.add_argument("id"); d.set_defaults(func=cmd_music, action="delete")
    mc = ma.add_parser("content", help="GET /music/{id}/content (download audio)")
    mc.add_argument("id"); mc.add_argument("--output", "-o"); mc.add_argument("--index", type=int)
    mc.set_defaults(func=cmd_music, action="content")
    ms = ma.add_parser("stream", help="GET /music/{id}/stream (download wav)")
    ms.add_argument("id"); ms.add_argument("--output", "-o"); ms.add_argument("--index", type=int)
    ms.set_defaults(func=cmd_music, action="stream")
    mt = ma.add_parser("timestamps", help="GET /music/{id}/timestamps/stream (SSE or file)")
    mt.add_argument("id"); mt.add_argument("--output", "-o"); mt.add_argument("--index", type=int)
    mt.add_argument("--stream", action="store_true", help="Relay SSE to stdout")
    mt.set_defaults(func=cmd_music, action="timestamps")

    return p


def main():
    args = arg_parser().parse_args()
    try:
        args.func(args)
    except VultrApiError as e:
        print(json.dumps({"error": {"status": e.status, "message": str(e), "url": e.url}}, indent=2),
              file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()