"""
Tests for the UDBHAV 2K27 certificate worker.

Runs without the real template/fonts by generating a temporary placeholder
template image and using whatever TrueType font the OS provides. This verifies
the rendering pipeline and the MIME attachment structure end-to-end.

    python test_certificate_worker.py
"""

from __future__ import annotations

import json
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw

from certificate_worker import (
    CertificateInput,
    WorkerConfig,
    build_email,
    render_certificate,
    send_certificate_email,
)


def _make_placeholder_template(path: Path) -> None:
    img = Image.new("RGB", (1754, 1240), "#fdfaf3")
    draw = ImageDraw.Draw(img)
    draw.rectangle([40, 40, 1714, 1200], outline="#0b3b2e", width=10)
    img.save(path)


def _worker_config(template: Path) -> WorkerConfig:
    return WorkerConfig(
        template_path=str(template),
        output_dir=str(template.parent / "out"),
        fields=json.loads(json.dumps(WorkerConfig(template_path=str(template)).fields)),
        smtp={
            "host": "smtp.gmail.com",
            "port": 465,
            "username": "test@example.com",
            "password": "app-password",
            "from_email": "test@example.com",
            "from_name": "UDBHAV 2K27",
            "subject": "Your UDBHAV 2K27 Participation Certificate",
        },
        brand={
            "event_name": "UDBHAV 2K27",
            "college_name": "SRKR Engineering College",
            "club_name": "SRKR CSI Club",
        },
    )


def test_render(workdir: Path) -> dict:
    template = workdir / "template.png"
    _make_placeholder_template(template)
    cfg = _worker_config(template)
    cert = CertificateInput(
        full_name="Sai Ram Chitturi",
        team_name="Team Alpha",
        cert_id="UDB27-CERT-1001",
    )
    result = render_certificate(cfg, cert, workdir / "out")
    assert Path(result["png_path"]).exists(), "PNG was not created"
    assert Path(result["pdf_path"]).exists(), "PDF was not created"
    assert result["file_size"] > 0
    with Image.open(result["png_path"]) as img:
        assert img.size == (1754, 1240)
    return result


def test_email_attachment(workdir: Path, png_path: str) -> None:
    template = workdir / "template.png"
    cfg = _worker_config(template)
    cert = CertificateInput(
        full_name="Sai Ram Chitturi",
        team_name="Team Alpha",
        cert_id="UDB27-CERT-1001",
    )
    msg = build_email(cfg, cert, png_path, recipient="participant@example.com")
    assert msg["Subject"] == "Your UDBHAV 2K27 Participation Certificate"
    assert "participant@example.com" in msg["To"]
    parts = list(msg.walk())
    html = next(p for p in parts if p.get_content_type() == "text/html")
    plain = next(p for p in parts if p.get_content_type() == "text/plain")
    image = next(p for p in parts if p.get_content_type() == "image/png")
    assert "UDBHAV 2K27" in html.get_payload(decode=True).decode("utf-8")
    assert "UDB27-CERT-1001" in plain.get_payload(decode=True).decode("utf-8")
    payload = image.get_payload(decode=True)
    assert payload[:8] == b"\x89PNG\r\n\x1a\n", "Attachment is not a valid PNG"
    disposition = image.get("Content-Disposition", "")
    assert "attachment" in disposition
    assert "UDB27-CERT-1001" in disposition
    assert msg.get_payload()[0].get_content_type() == "multipart/alternative"


def test_email_escapes_names(workdir: Path, png_path: str) -> None:
    cfg = _worker_config(workdir / "template.png")
    cert = CertificateInput(
        full_name="<b>Sai</b> & Ram", team_name="<script>x</script>", cert_id="UDB27-CERT-1002"
    )
    msg = build_email(cfg, cert, png_path, recipient="participant@example.com")
    html = next(p for p in msg.walk() if p.get_content_type() == "text/html")
    body = html.get_payload(decode=True).decode("utf-8")
    assert "&lt;b&gt;Sai&lt;/b&gt; &amp; Ram" in body
    assert "<script>" not in body


def test_dry_run_send(workdir: Path, png_path: str) -> None:
    template = workdir / "template.png"
    cfg = _worker_config(template)
    cert = CertificateInput(full_name="Sai Ram", team_name="Team Alpha", cert_id="UDB27-CERT-1001")
    res = send_certificate_email(cfg, cert, png_path, "participant@example.com", dry_run=True)
    assert res["dry_run"] is True
    assert res["to"] == "participant@example.com"


def main() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        workdir = Path(tmp)
        result = test_render(workdir)
        test_email_attachment(workdir, result["png_path"])
        test_email_escapes_names(workdir, result["png_path"])
        test_dry_run_send(workdir, result["png_path"])
        print("ALL CERTIFICATE WORKER TESTS PASSED")
        print("rendered:", result["width"], "x", result["height"], "bytes:", result["file_size"])


if __name__ == "__main__":
    main()
