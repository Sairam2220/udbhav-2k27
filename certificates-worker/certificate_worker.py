"""
UDBHAV 2K27 — Participant Certificate Generator + Gmail Sender
================================================================
Same simple, reliable approach as the AARAMBH 2K26 script:

  1. Open the certificate template image with Pillow.
  2. Draw the participant's name at the configured position with the
     configured Roboto font, size, alignment and colour.
  3. Save the certificate as a PNG (and a matching PDF).
  4. Email the certificate as a MIME attachment through Gmail SMTP SSL
     (smtp.gmail.com:465).

This module holds the reusable, testable logic. The HTTP wrapper lives in
``app.py``. Run it directly to render a single certificate for testing:

    python certificate_worker.py --name "Sai Ram" --team "Team Alpha" \
        --cert-id "UDB27-CERT-1001" --out ./out

Configuration lives in a JSON file (``config.json``) or environment
variables, so no layout values are hard-coded here:

    template_path   path to the UDBHAV 2K27 certificate template image
    output_dir      where generated certificates are written (default ./out)
    fields          placement of each text field on the template:
        name    {x, y, font, size, color, max_width, align}
        team    {x, y, font, size, color, max_width, align}
        cert_id {x, y, font, size, color, max_width, align}
    fonts           short name -> .ttf path (Roboto by default)
    smtp            {host, port, username, password, from_name, subject}
    brand           {event_name, college_name, club_name, logo_path}

Coordinates are absolute pixels on the template image.
"""

from __future__ import annotations

import argparse
import json
import os
import smtplib
import sys
from dataclasses import dataclass, field
from email.mime.image import MIMEImage
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr, formatdate, make_msgid
from html import escape
from pathlib import Path
from typing import Any

from PIL import Image, ImageColor, ImageDraw, ImageFont

# ---------------------------------------------------------------------------
# Defaults (Roboto — same font family as AARAMBH 2K26)
# ---------------------------------------------------------------------------

DEFAULT_FONTS = {
    "regular": "Roboto-Regular.ttf",
    "medium": "Roboto-Medium.ttf",
    "bold": "Roboto-Bold.ttf",
    "italic": "Roboto-Italic.ttf",
}

DEFAULT_FIELDS = {
    "name": {
        "x": 0.5,  # fractional position is supported too (multiplied by width)
        "y": 0.52,
        "font": "bold",
        "size": 92,
        "color": "#0b3b2e",
        "max_width": 0.72,
        "align": "center",
    },
    "team": {
        "x": 0.5,
        "y": 0.63,
        "font": "medium",
        "size": 40,
        "color": "#1f4d40",
        "max_width": 0.62,
        "align": "center",
    },
    "cert_id": {
        "x": 0.5,
        "y": 0.80,
        "font": "regular",
        "size": 26,
        "color": "#4b6b60",
        "max_width": 0.55,
        "align": "center",
    },
}


# ---------------------------------------------------------------------------
# Config loading
# ---------------------------------------------------------------------------


@dataclass
class WorkerConfig:
    template_path: str
    output_dir: str = "out"
    fonts: dict[str, str] = field(default_factory=lambda: dict(DEFAULT_FONTS))
    fields: dict[str, dict[str, Any]] = field(
        default_factory=lambda: json.loads(json.dumps(DEFAULT_FIELDS))
    )
    smtp: dict[str, Any] = field(default_factory=dict)
    brand: dict[str, Any] = field(default_factory=dict)

    @classmethod
    def load(cls, path: str | os.PathLike[str] | None = None) -> "WorkerConfig":
        """Load config from JSON (if present), then override with env vars."""
        data: dict[str, Any] = {}
        config_path = path or os.environ.get("CERTIFICATE_CONFIG")
        if config_path and Path(config_path).exists():
            data = json.loads(Path(config_path).read_text(encoding="utf-8"))

        # Environment overrides (useful on hosts / CI where secrets live in env).
        env = os.environ
        template = env.get("CERTIFICATE_TEMPLATE_PATH") or data.get("template_path")
        if not template:
            raise ValueError(
                "Template path is not configured. Set template_path in config.json "
                "or the CERTIFICATE_TEMPLATE_PATH environment variable."
            )
        cfg = cls(
            template_path=str(template),
            output_dir=env.get("CERTIFICATE_OUTPUT_DIR") or data.get("output_dir", "out"),
            fonts={**DEFAULT_FONTS, **data.get("fonts", {})},
            fields=_merge_fields(data.get("fields", {})),
            smtp=_smtp_from_env(data.get("smtp", {})),
            brand={**data.get("brand", {}), **_brand_from_env()},
        )
        return cfg


def _merge_fields(overrides: dict[str, Any]) -> dict[str, dict[str, Any]]:
    merged = json.loads(json.dumps(DEFAULT_FIELDS))
    for key, value in (overrides or {}).items():
        merged.setdefault(key, {}).update(value)
    return merged


def _smtp_from_env(base: dict[str, Any]) -> dict[str, Any]:
    env = os.environ
    out = dict(base or {})
    env_map = {
        "host": "GMAIL_SMTP_HOST",
        "port": "GMAIL_SMTP_PORT",
        "username": "GMAIL_USERNAME",
        "password": "GMAIL_APP_PASSWORD",
        "from_name": "GMAIL_FROM_NAME",
        "from_email": "GMAIL_FROM_EMAIL",
    }
    for key, env_name in env_map.items():
        if env.get(env_name):
            value: Any = env[env_name]
            if key == "port":
                value = int(value)
            out[key] = value
    out.setdefault("host", "smtp.gmail.com")
    out.setdefault("port", 465)
    return out


def _brand_from_env() -> dict[str, Any]:
    env = os.environ
    keys = {
        "event_name": "CERT_EVENT_NAME",
        "college_name": "CERT_COLLEGE_NAME",
        "club_name": "CERT_CLUB_NAME",
        "logo_path": "CERT_LOGO_PATH",
    }
    return {k: env[v] for k, v in keys.items() if env.get(v)}


# ---------------------------------------------------------------------------
# Certificate rendering (Pillow)
# ---------------------------------------------------------------------------


@dataclass
class CertificateInput:
    full_name: str
    team_name: str
    cert_id: str


def _load_font(fonts: dict[str, str], short_name: str, size: int) -> ImageFont.FreeTypeFont:
    candidates = []
    name = fonts.get(short_name) or fonts.get("regular") or "Roboto-Regular.ttf"
    candidates.append(name)
    candidates.append(str(Path("fonts") / name))
    candidates.append(str(Path(__file__).parent / "fonts" / name))
    for candidate in candidates:
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size)
    # Fall back to a likely system font; error clearly if nothing resolves.
    for fallback in (
        "C:/Windows/Fonts/arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/Library/Fonts/Arial.ttf",
    ):
        if Path(fallback).exists():
            return ImageFont.truetype(fallback, size)
    raise FileNotFoundError(
        f"Font '{name}' not found. Place Roboto .ttf files in ./fonts or set "
        "the fonts map in config.json."
    )


def _draw_field(
    draw: ImageDraw.ImageDraw,
    image: Image.Image,
    field_cfg: dict[str, Any],
    text: str,
    fonts: dict[str, str],
) -> None:
    """Draw one text field; supports fractional or pixel coordinates."""
    width, height = image.size

    def coord(value: float, extent: int) -> float:
        # 0..1 means fractional; anything larger is treated as pixels.
        return value * extent if 0 < value <= 1 else value

    x = coord(field_cfg.get("x", 0.5), width)
    y = coord(field_cfg.get("y", 0.5), height)
    size = int(field_cfg.get("size", 48))
    color = ImageColor.getrgb(field_cfg.get("color", "#111111"))
    align = field_cfg.get("align", "center")

    font = _load_font(fonts, field_cfg.get("font", "regular"), size)
    text = text or ""

    # Shrink the font if the text would overflow max_width.
    max_width = field_cfg.get("max_width", 0.8)
    max_width_px = max_width * width if 0 < max_width <= 1 else max_width
    if max_width_px and text:
        while size > 10:
            bbox = draw.textbbox((0, 0), text, font=font)
            if bbox[2] - bbox[0] <= max_width_px:
                break
            size -= 2
            font = _load_font(fonts, field_cfg.get("font", "regular"), size)

    bbox = draw.textbbox((0, 0), text, font=font)
    text_w = bbox[2] - bbox[0]
    text_h = bbox[3] - bbox[1]

    if align == "center":
        px = x - text_w / 2
    elif align == "right":
        px = x - text_w
    else:
        px = x

    # Vertically center on the anchor y using the text bbox.
    py = y - text_h / 2 - bbox[1]
    draw.text((px, py), text, font=font, fill=color)


def render_certificate(
    cfg: WorkerConfig,
    cert: CertificateInput,
    out_dir: str | os.PathLike[str] | None = None,
) -> dict[str, Any]:
    """Render one certificate image and PDF. Returns paths + file size."""
    template_path = Path(cfg.template_path)
    if not template_path.exists():
        raise FileNotFoundError(f"Certificate template not found: {template_path}")

    base = Image.open(template_path)
    if base.mode not in ("RGB", "RGBA"):
        base = base.convert("RGB")
    image = base.copy()
    draw = ImageDraw.Draw(image)

    _draw_field(draw, image, cfg.fields["name"], cert.full_name, cfg.fonts)
    _draw_field(draw, image, cfg.fields["team"], cert.team_name, cfg.fonts)
    _draw_field(draw, image, cfg.fields["cert_id"], cert.cert_id, cfg.fonts)

    target_dir = Path(out_dir or cfg.output_dir)
    target_dir.mkdir(parents=True, exist_ok=True)
    safe_id = cert.cert_id.replace("/", "_").replace("\\", "_")
    png_path = target_dir / f"{safe_id}.png"
    pdf_path = target_dir / f"{safe_id}.pdf"

    if image.mode == "RGBA":
        image.save(png_path, format="PNG")
    else:
        image.save(png_path, format="PNG")
    image.convert("RGB").save(pdf_path, format="PDF", resolution=150.0)

    return {
        "cert_id": cert.cert_id,
        "png_path": str(png_path),
        "pdf_path": str(pdf_path),
        "file_size": png_path.stat().st_size,
        "width": image.width,
        "height": image.height,
    }


# ---------------------------------------------------------------------------
# Email (Gmail SMTP SSL, MIME attachment)
# ---------------------------------------------------------------------------


def build_email(
    cfg: WorkerConfig,
    cert: CertificateInput,
    png_path: str,
    *,
    recipient: str | None = None,
) -> MIMEMultipart:
    """Build the certificate email with the PNG attached."""
    brand = cfg.brand or {}
    event_name = brand.get("event_name", "UDBHAV 2K27")
    college_name = brand.get("college_name", "SRKR Engineering College")
    club_name = brand.get("club_name", "SRKR CSI Club")
    subject = cfg.smtp.get("subject") or f"Your {event_name} Participation Certificate"
    from_email = cfg.smtp.get("from_email") or cfg.smtp.get("username") or ""
    from_name = cfg.smtp.get("from_name") or event_name

    to_addr = recipient
    if not to_addr:
        raise ValueError("Recipient email is required to send a certificate.")

    msg = MIMEMultipart("mixed")
    msg["Subject"] = subject
    msg["From"] = formataddr((from_name, from_email))
    msg["To"] = to_addr
    msg["Date"] = formatdate(localtime=True)
    msg["Message-ID"] = make_msgid(domain="udbhav2k27.local")

    plain = (
        f"Hello {cert.full_name},\n\n"
        f"Congratulations on participating in {event_name} at {college_name}, "
        f"organised by {club_name}.\n\n"
        f"Your participation certificate (ID: {cert.cert_id}) is attached to this "
        f"email.\n\n"
        f"Team: {cert.team_name}\n"
        f"Certificate ID: {cert.cert_id}\n\n"
        f"Keep this certificate ID for verification.\n\n"
        f"Warm regards,\n{club_name}\n{college_name}"
    )

    html = f"""\
<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#020c09;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#020c09;padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="620" cellspacing="0" cellpadding="0" style="max-width:620px;background:#041a13;border:1px solid #0f3d2e;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:28px 32px 8px 32px;">
                <p style="margin:0;font-size:12px;letter-spacing:3px;color:#6ee7b7;text-transform:uppercase;">{escape(event_name)}</p>
                <h1 style="margin:8px 0 0 0;font-size:24px;color:#ecfdf5;">Your Participation Certificate</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px 8px 32px;color:#cbd5e1;font-size:15px;line-height:1.6;">
                <p style="margin:0 0 12px 0;">Hello <strong style="color:#ecfdf5;">{escape(cert.full_name)}</strong>,</p>
                <p style="margin:0 0 12px 0;">
                  Congratulations on participating in <strong>{escape(event_name)}</strong> at
                  {escape(college_name)}, organised by {escape(club_name)}. Your participation
                  certificate is attached to this email.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:8px 32px 8px 32px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="background:#020c09;border-radius:12px;border:1px solid #0f3d2e;">
                  <tr>
                    <td style="color:#94a3b8;font-size:13px;">Certificate ID</td>
                    <td style="color:#6ee7b7;font-size:13px;font-family:monospace;">{escape(cert.cert_id)}</td>
                  </tr>
                  <tr>
                    <td style="color:#94a3b8;font-size:13px;">Team</td>
                    <td style="color:#e2e8f0;font-size:13px;">{escape(cert.team_name)}</td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px 28px 32px;color:#94a3b8;font-size:13px;line-height:1.6;">
                <p style="margin:0 0 6px 0;">Keep this certificate ID for verification.</p>
                <p style="margin:0;">Warm regards,<br /><strong style="color:#ecfdf5;">{escape(club_name)}</strong><br />{escape(college_name)}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
"""

    # Plain text and HTML are two versions of one body, so they belong in an
    # "alternative" part; directly under "mixed" some clients show both.
    alternative = MIMEMultipart("alternative")
    alternative.attach(MIMEText(plain, "plain", "utf-8"))
    alternative.attach(MIMEText(html, "html", "utf-8"))
    msg.attach(alternative)

    png_bytes = Path(png_path).read_bytes()
    attachment = MIMEImage(png_bytes, _subtype="png")
    attachment.add_header(
        "Content-Disposition",
        "attachment",
        filename=f"UDBHAV-2K27-Certificate-{cert.cert_id}.png",
    )
    msg.attach(attachment)
    return msg


def send_certificate_email(
    cfg: WorkerConfig,
    cert: CertificateInput,
    png_path: str,
    recipient: str,
    *,
    dry_run: bool = False,
) -> dict[str, Any]:
    """Send the certificate via Gmail SMTP SSL (smtp.gmail.com:465)."""
    smtp = cfg.smtp
    username = smtp.get("username")
    password = smtp.get("password")
    if not username or not password:
        raise ValueError(
            "Gmail SMTP credentials are not configured. Set GMAIL_USERNAME and "
            "GMAIL_APP_PASSWORD (a Gmail App Password, not the account password)."
        )
    msg = build_email(cfg, cert, png_path, recipient=recipient)
    host = smtp.get("host", "smtp.gmail.com")
    port = int(smtp.get("port", 465))

    if dry_run:
        return {"dry_run": True, "to": recipient, "subject": msg["Subject"]}

    with smtplib.SMTP_SSL(host, port, timeout=60) as server:
        server.login(username, password)
        server.sendmail(smtp.get("from_email") or username, [recipient], msg.as_string())
    return {"sent": True, "to": recipient, "subject": msg["Subject"]}





# ---------------------------------------------------------------------------
# CLI (test one certificate without the HTTP server)
# ---------------------------------------------------------------------------


def _cli() -> int:
    parser = argparse.ArgumentParser(description="Render/send one UDBHAV certificate")
    parser.add_argument("--name", required=True)
    parser.add_argument("--team", default="")
    parser.add_argument("--cert-id", required=True)
    parser.add_argument("--out", default=None)
    parser.add_argument("--config", default=None)
    parser.add_argument("--send-to", default=None, help="Send the certificate to this email")
    parser.add_argument("--dry-run", action="store_true", help="Build the email but do not send")
    args = parser.parse_args()

    cfg = WorkerConfig.load(args.config)
    cert = CertificateInput(full_name=args.name, team_name=args.team, cert_id=args.cert_id)
    result = render_certificate(cfg, cert, args.out)
    print(json.dumps(result, indent=2))
    if args.send_to:
        sent = send_certificate_email(cfg, cert, result["png_path"], args.send_to, dry_run=args.dry_run)
        print(json.dumps(sent, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(_cli())
