"""Smoke-test the HTTP worker (auth + /generate) without Gmail."""

from __future__ import annotations

import base64
import json
import os
import tempfile
import threading
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

from PIL import Image, ImageDraw

import app as worker_app


def _make_template(path: Path) -> None:
    img = Image.new("RGB", (1754, 1240), "#fdfaf3")
    ImageDraw.Draw(img).rectangle([40, 40, 1714, 1200], outline="#0b3b2e", width=10)
    img.save(path)


def _post(url: str, payload: dict, secret: str | None) -> tuple[int, dict]:
    data = json.dumps(payload).encode("utf-8")
    headers = {"Content-Type": "application/json"}
    if secret is not None:
        headers["X-Worker-Secret"] = secret
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        return err.code, json.loads(err.read().decode("utf-8"))


def main() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        template = Path(tmp) / "template.png"
        _make_template(template)
        os.environ["CERTIFICATE_TEMPLATE_PATH"] = str(template)
        os.environ["WORKER_SECRET"] = "test-secret"

        server = ThreadingHTTPServer(("127.0.0.1", 0), worker_app.Handler)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            base = f"http://127.0.0.1:{port}"
            # Health (no auth)
            with urllib.request.urlopen(base + "/health", timeout=10) as resp:
                assert resp.status == 200
                assert json.loads(resp.read())["ok"] is True

            # Missing secret -> 401
            status, body = _post(
                base + "/generate",
                {"name": "Sai Ram", "team_name": "Team Alpha", "cert_id": "UDB27-CERT-1001"},
                None,
            )
            assert status == 401, (status, body)

            # Generate -> PNG returned
            status, body = _post(
                base + "/generate",
                {"name": "Sai Ram", "team_name": "Team Alpha", "cert_id": "UDB27-CERT-1001"},
                "test-secret",
            )
            assert status == 200, (status, body)
            assert body["ok"] is True
            png = base64.b64decode(body["png_base64"])
            assert png[:8] == b"\x89PNG\r\n\x1a\n"
            assert body["width"] == 1754 and body["height"] == 1240
            print("HTTP WORKER TESTS PASSED")
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
