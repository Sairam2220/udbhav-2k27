"""
UDBHAV 2K27 — Certificate Worker HTTP service
=============================================
A tiny, stdlib-only HTTP service that wraps ``certificate_worker.py`` so the
Supabase Edge Function (``certificate-api``) can generate and email
certificates using Pillow + Gmail SMTP SSL.

Security:
  * Every request must carry the shared secret ``X-Worker-Secret`` header
    (``WORKER_SECRET`` env var). Without it the request is rejected with 401.
  * Only the Edge Function knows the secret; the service-role key and the
    Gmail App Password never reach the browser.
  * The service is stateless: the Edge Function stores certificate status in
    Supabase and passes everything needed per request.

Endpoints (JSON):
  GET  /health                 -> { ok: true }
  POST /generate               -> { ok, png_base64, file_size, width, height }
       body: { name, team_name, cert_id }
  POST /send                   -> { ok, message_id }
       body: { name, team_name, cert_id, email, png_base64? }
  POST /template/analyze       -> { ok, width, height }  (validates template)

Run:
    WORKER_SECRET=... CERTIFICATE_TEMPLATE_PATH=... \\
    GMAIL_USERNAME=... GMAIL_APP_PASSWORD=... \\
    python app.py --host 0.0.0.0 --port 8080
"""

from __future__ import annotations

import argparse
import base64
import hmac
import json
import os
import re
import sys
import tempfile
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

from PIL import Image

from certificate_worker import (
    CertificateInput,
    WorkerConfig,
    build_email,
    render_certificate,
    send_certificate_email,
)

MAX_BODY_BYTES = 25 * 1024 * 1024  # 25 MB
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$")


def _load_config() -> WorkerConfig:
    return WorkerConfig.load()


class Handler(BaseHTTPRequestHandler):
    server_version = "UDBHAV-Certificate-Worker/1.0"

    # -- helpers ---------------------------------------------------------
    def _json(self, status: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _error(self, status: int, message: str) -> None:
        self._json(status, {"ok": False, "error": message})

    def _read_json(self) -> dict[str, Any] | None:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self._error(400, "Invalid Content-Length")
            return None
        if length <= 0 or length > MAX_BODY_BYTES:
            self._error(413 if length > MAX_BODY_BYTES else 400, "Invalid body size")
            return None
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self._error(400, "Body must be valid JSON")
            return None
        if not isinstance(data, dict):
            self._error(400, "Body must be a JSON object")
            return None
        return data

    def _authorized(self) -> bool:
        expected = os.environ.get("WORKER_SECRET", "")
        if not expected:
            self._error(500, "WORKER_SECRET is not configured on the worker")
            return False
        provided = self.headers.get("X-Worker-Secret", "")
        if not hmac.compare_digest(provided.encode(), expected.encode()):
            self._error(401, "Unauthorized")
            return False
        return True

    def log_message(self, fmt: str, *args: Any) -> None:  # keep logs terse
        sys.stderr.write("[worker] " + (fmt % args) + "\n")

    # -- routes ----------------------------------------------------------
    def do_GET(self) -> None:  # noqa: N802
        if self.path == "/health":
            self._json(200, {"ok": True, "service": "udbhav-certificate-worker"})
            return
        self._error(404, "Not found")

    def do_POST(self) -> None:  # noqa: N802
        if not self._authorized():
            return
        try:
            if self.path == "/generate":
                self._handle_generate()
            elif self.path == "/send":
                self._handle_send()
            elif self.path == "/template/analyze":
                self._handle_template()
            else:
                self._error(404, "Not found")
        except Exception as exc:  # noqa: BLE001 — return JSON error to caller
            traceback.print_exc()
            self._error(500, f"Worker error: {exc}")

    # -- handlers --------------------------------------------------------
    def _handle_generate(self) -> None:
        body = self._read_json()
        if body is None:
            return
        name = str(body.get("name", "")).strip()
        team = str(body.get("team_name", "")).strip()
        cert_id = str(body.get("cert_id", "")).strip()
        if not name or not cert_id:
            self._error(422, "name and cert_id are required")
            return
        cfg = _load_config()
        cert = CertificateInput(full_name=name, team_name=team, cert_id=cert_id)
        with tempfile.TemporaryDirectory() as tmp:
            result = render_certificate(cfg, cert, tmp)
            png_bytes = Path(result["png_path"]).read_bytes()
        self._json(
            200,
            {
                "ok": True,
                "cert_id": cert_id,
                "png_base64": base64.b64encode(png_bytes).decode("ascii"),
                "file_size": result["file_size"],
                "width": result["width"],
                "height": result["height"],
            },
        )

    def _handle_send(self) -> None:
        body = self._read_json()
        if body is None:
            return
        name = str(body.get("name", "")).strip()
        team = str(body.get("team_name", "")).strip()
        cert_id = str(body.get("cert_id", "")).strip()
        email = str(body.get("email", "")).strip().lower()
        if not name or not cert_id or not EMAIL_RE.match(email):
            self._error(422, "name, cert_id and a valid email are required")
            return
        cfg = _load_config()
        cert = CertificateInput(full_name=name, team_name=team, cert_id=cert_id)

        png_b64 = body.get("png_base64")
        with tempfile.TemporaryDirectory() as tmp:
            if isinstance(png_b64, str):
                png_path = Path(tmp) / f"{cert_id}.png"
                png_path.write_bytes(base64.b64decode(png_b64))
            else:
                # No pre-generated image supplied: render it on the fly.
                png_path = Path(render_certificate(cfg, cert, tmp)["png_path"])
            # Build first so a config/template error is reported before sending.
            build_email(cfg, cert, str(png_path), recipient=email)
            result = send_certificate_email(cfg, cert, str(png_path), email)
        self._json(200, {"ok": True, "email_status": "sent", **result})

    def _handle_template(self) -> None:
        cfg = _load_config()
        path = Path(cfg.template_path)
        if not path.exists():
            self._error(404, f"Template not found: {path}")
            return
        with Image.open(path) as img:
            self._json(200, {"ok": True, "width": img.width, "height": img.height})


def main() -> int:
    parser = argparse.ArgumentParser(description="UDBHAV certificate worker")
    parser.add_argument("--host", default=os.environ.get("HOST", "0.0.0.0"))
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8080")))
    args = parser.parse_args()
    server = ThreadingHTTPServer((args.host, args.port), Handler)
    print(f"[worker] listening on http://{args.host}:{args.port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
