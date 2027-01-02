# Local end-to-end tests

One command starts a complete private copy of the system, runs every check and
removes it again:

```bash
sudo bash tests/run.sh
```

It uses the real migrations (0001 to 0020), the real Edge Functions, the real
certificate worker and a production build of the website. PostgreSQL, PostgREST,
Gmail, Cloudflare Turnstile and Google Drive run or are imitated on this computer.

**It never touches the live project.** Every address in it is 127.0.0.1, no
real email is sent, and all keys and passwords are made up for the test. Do not
put real credentials in this folder. None are needed.

## What it needs

- A disposable Linux x64 machine or container, as root. While running, it adds three
  lines to `/etc/hosts` (removed at the end) so that Gmail, Cloudflare and Google
  point to this computer, and uses ports 443, 465, 3001, 5174, 5175, 54398, 54399
  and 55432.
- Node 22+, Python 3 with `venv`, `openssl`, `curl`, PostgreSQL 15+ server
  (Ubuntu: `apt install postgresql python3-venv`).
- `npm ci` in the project folder.
- Chromium for Playwright. If it is missing, after the first run:
  `cd tests && npx playwright install chromium`.

The first run downloads the test packages, PostgREST (checked by SHA-256) and
Pillow into `tests/node_modules` and `tests/.cache`. The website's own
dependencies do not change. A run takes about five minutes.

## What it checks

| Suite                         | Checks | Covers                                                                                                        |
| ----------------------------- | -----: | ------------------------------------------------------------------------------------------------------------- |
| `backend/core`                |    104 | Registration, Team IDs, payments, tasks, certificates, email                                                  |
| `backend/access-matrix`       |     39 | Every staff action and every table, for each kind of caller                                                   |
| `backend/admin-content`       |     27 | Tasks for visitors, Sample PPT, export log                                                                    |
| `backend/operations`          |    153 | Payment centre, evaluation, dashboards, reports                                                               |
| `backend/roles`               |    144 | Admin, Lab Lead / Tech Lead, Payment Verifier rights                                                          |
| `backend/task-board`          |     92 | Hackathon Task Board                                                                                          |
| `backend/tshirts`             |     20 | Teams of 4 to 6 without T-shirt sizes, reports                                                                |
| `backend/security-fixes`      |    113 | C3, H1, H3, H4, H5, H6                                                                                        |
| `backend/migration-0013`      |     38 | Data kept, access rules, Round 2 rule, limits, undo                                                           |
| `backend/ppt-submission`      |    116 | Know Your Status, PPT submission, Drive storage, management                                                   |
| `backend/migration-0014`      |     12 | Data kept, everything off, submission rules, undo                                                             |
| `backend/auth-access`         |     31 | Each role, no or ended sign-in, Supabase Auth failing                                                         |
| `backend/migration-0015`      |     14 | Data kept although old teams clash, new clashes refused, undo                                                 |
| `backend/privacy-policy`      |     24 | Anyone reads, only an admin publishes, versions kept, undo                                                    |
| `backend/migration-0017`      |      9 | Round 2 ₹800 per member: old payments kept, exact amount, undo                                                |
| `backend/migration-0020`      |     18 | Team IDs from 1000, never twice, also at the same moment; corrections; undo                                   |
| `backend/corrections`         |     41 | Payment emails, private correction link, status, resubmission, failures                                       |
| `backend/unique-registration` |     32 | One team per student and per name, also at the same moment                                                    |
| `browser/*` (first seven)     |    295 | Public pages, registration, dashboards, desktop and phone                                                     |
| `browser/security-fixes`      |     18 | Recovery, Round 2 page, UTR field, CAPTCHA off                                                                |
| `browser/gallery`             |     18 | The "Our Moments" row, group photograph and lightbox                                                          |
| `browser/captcha`             |      9 | CAPTCHA on, with a stand-in for Cloudflare                                                                    |
| `browser/ppt-submission`      |     50 | Status search, PPT page, admin section                                                                        |
| `browser/payment-step`        |     18 | QR code, WhatsApp groups, Team ID card, screen after submitting                                               |
| `backend/whatsapp-links`      |     21 | Only an admin saves the links, only invite links, undo                                                        |
| `browser/round2-qr`           |      9 | Round 2 QR code: own account, exact fee, same amount on the server                                            |
| `browser/corrections`         |     19 | Correction from decision to second check; no Round 2 on public pages                                          |
| `browser/whatsapp-links`      |      9 | Editor in the Admin Panel, each button opens its own group                                                    |
| `browser/terminology`         |      6 | Team Captain and Avengers on all pages, in emails and reports                                                 |
| `browser/privacy-policy`      |     15 | Public page, editor in the Admin Panel                                                                        |
| `browser/site-quality`        |     23 | Security headers, background, intro, all links and problem statements, keyboard, no connection, HTML in names |
| `browser/auth-session`        |      8 | One admin on two devices, a sign-in that was ended                                                            |
| `browser/unique-registration` |     10 | Used names and students are refused before paying                                                             |
| `browser/downloads`           |      3 | Sample PPT and task files                                                                                     |

The first seven browser suites are task-board 32, home-buttons 20, public-site
55, tshirts 24, registration-admin 59, verifier 40 and mobile 60.

A suite counts as failed when one check fails or when fewer checks ran than
expected. Update the number in `run.sh` when you add a check. Logs and
screenshots are in `tests/.work`.

Only the unit tests:

```bash
npx deno test --allow-env --allow-read supabase/functions/_shared/
```

## What it cannot show

Whether Supabase's servers really pass on `cf-connecting-ip`, whether the live
Gmail and Turnstile keys work, and what is in the live database. Those need a
check on the deployed project.
