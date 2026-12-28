# UDBHAV 2K27 — Certificate Worker (Pillow + Gmail SMTP SSL)

Python service that generates participation certificates from the UDBHAV 2K27
template with **Pillow** and emails them through **Gmail SMTP SSL**
(`smtp.gmail.com:465`) with a MIME attachment — the same simple approach used
for AARAMBH 2K26.

Pillow cannot run inside a Deno Edge Function, so this worker is deployed as a
small separate Python service. The `certificate-api` Supabase Edge Function
(admin-gated) calls it with a shared secret and stores all status in Supabase.

```
Admin Panel  ──►  Edge Function certificate-api  ──►  Worker (Python/Pillow)
 (React)           (admin JWT + service role)          ──►  Gmail SMTP SSL 465
                        │
                        └──► Supabase (public.certificates + certificates bucket)
```

## 1. Prerequisites

- Python 3.10+
- Pillow: `pip install -r requirements.txt`
- The **UDBHAV 2K27 certificate template image** (PNG/JPG) placed at:
  `certificates-worker/templates/udbhav-2k27-certificate.png`
  (must be the UDBHAV 2K27 template, not the AARAMBH image)
- Roboto fonts placed in `certificates-worker/fonts/`:
  `Roboto-Regular.ttf`, `Roboto-Medium.ttf`, `Roboto-Bold.ttf`, `Roboto-Italic.ttf`
  (download: https://fonts.google.com/specimen/Roboto)
- A Gmail account with **2-Step Verification enabled** and a 16-character
  **App Password** (Google Account → Security → App passwords)

## 2. Configure the layout

Copy `config.example.json` to `config.json` and adjust the `fields` values so the
name / team / certificate ID land in the right place on your template:

```json
{
  "fields": {
    "name": {
      "x": 0.5,
      "y": 0.52,
      "font": "bold",
      "size": 92,
      "color": "#0b3b2e",
      "max_width": 0.72,
      "align": "center"
    },
    "team": {
      "x": 0.5,
      "y": 0.63,
      "font": "medium",
      "size": 40,
      "color": "#1f4d40",
      "max_width": 0.62,
      "align": "center"
    },
    "cert_id": {
      "x": 0.5,
      "y": 0.8,
      "font": "regular",
      "size": 26,
      "color": "#4b6b60",
      "max_width": 0.55,
      "align": "center"
    }
  }
}
```

- `x` / `y`: `0..1` values are fractions of the image width/height; values `> 1`
  are absolute pixels.
- `max_width`: `0..1` fraction or absolute pixels; the font shrinks to fit.
- `align`: `center` | `left` | `right`.

## 3. Test one certificate locally (no email)

```powershell
cd certificates-worker
python certificate_worker.py --name "Sai Ram Chitturi" --team "Team Alpha" --cert-id "UDB27-CERT-1001" --config config.json
```

This writes `out/UDB27-CERT-1001.png` and `.pdf`. Open the PNG to check placement.

## 4. Test one email (dry run, then real)

Set the Gmail credentials as environment variables (never commit them):

```powershell
$env:GMAIL_USERNAME="yourgmail@gmail.com"
$env:GMAIL_APP_PASSWORD="your16charapppassword"
$env:CERTIFICATE_TEMPLATE_PATH="templates/udbhav-2k27-certificate.png"
```

Dry run (builds the MIME message, prints it, sends nothing):

```powershell
python certificate_worker.py --name "Sai Ram Chitturi" --team "Team Alpha" --cert-id "UDB27-CERT-1001" --send-to you@example.com --dry-run
```

Real send (emails the PNG as an attachment):

```powershell
python certificate_worker.py --name "Sai Ram Chitturi" --team "Team Alpha" --cert-id "UDB27-CERT-1001" --send-to you@example.com
```

Check the inbox and confirm the PNG attachment opens.

## 5. Run the worker as a service

```powershell
$env:WORKER_SECRET="a-long-random-string"
$env:CERTIFICATE_TEMPLATE_PATH="templates/udbhav-2k27-certificate.png"
python app.py --host 0.0.0.0 --port 8080
```

Endpoints (all except `/health` require the `X-Worker-Secret` header):

| Method | Path                | Purpose                                     |
| ------ | ------------------- | ------------------------------------------- |
| GET    | `/health`           | liveness check                              |
| POST   | `/generate`         | render PNG, returns base64                  |
| POST   | `/send`             | email the PNG attachment via Gmail SMTP SSL |
| POST   | `/template/analyze` | template width/height                       |

## 6. Deploy the worker

Any Python host works. The Edge Function needs a public HTTPS URL.

**Option A — Render (recommended, free tier allowed):**

1. Push this repo to GitHub.
2. Render → New → Web Service → select the repo.
3. Root directory: `certificates-worker`
4. Build command: `pip install -r requirements.txt`
5. Start command: `python app.py --host 0.0.0.0 --port $PORT`
6. Environment variables:
   - `WORKER_SECRET` (long random string)
   - `GMAIL_USERNAME`
   - `GMAIL_APP_PASSWORD` (Gmail App Password)
   - `GMAIL_FROM_EMAIL` (optional, defaults to `GMAIL_USERNAME`)
   - `CERTIFICATE_TEMPLATE_PATH=templates/udbhav-2k27-certificate.png`
   - `CERTIFICATE_CONFIG=config.json`
7. Include `templates/udbhav-2k27-certificate.png`, `fonts/*.ttf`, `config.json`
   in the repo (or mount them as persistent disk files).

**Option B — any VPS:** `python app.py` behind HTTPS (nginx/Caddy) or a
long-running service (systemd), same environment variables.

## 7. Connect Supabase

Set the secrets on the Supabase project (never in frontend code):

```powershell
npx supabase secrets set WORKER_URL="https://your-worker.onrender.com" WORKER_SECRET="same-long-random-string" --project-ref sunpprziownuvmovpnln
```

Redeploy the Edge Function (already deployed in this repo):

```powershell
npx supabase functions deploy certificate-api --project-ref sunpprziownuvmovpnln
```

## 8. Local tests

```powershell
python test_certificate_worker.py   # rendering + PDF + MIME attachment + dry-run send
python test_http_worker.py          # HTTP auth + /generate
```

## Notes

- The certificate ID (`UDB27-CERT-1001`, …) is allocated by the database
  sequence `public.certificate_id_seq` — unique and never reused.
- Each participant (team member) has exactly one certificate row
  (`certificates.member_id` is UNIQUE), so duplicate certificates are prevented.
- A certificate is marked `sent` only after Gmail SMTP accepts the message; a
  failed send is stored as `failed` with the error and can be retried.
- Bulk send only touches certificates with `email_status` in
  `not_sent`/`failed`, so already-sent participants are never emailed twice.
