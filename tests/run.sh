#!/usr/bin/env bash
# Runs every backend and browser check on this computer only: its own database,
# the real migrations and Edge Functions, and a fake Gmail, Cloudflare and Google.
# It never contacts the live Supabase project or sends a real email.
# Usage: bash tests/run.sh          (see tests/README.md for what it needs)
#        bash tests/run.sh backend/core backend/ppt-submission   (only these)
set -u
[ "$(id -u)" = 0 ] || { echo "Run as root, in a disposable Linux machine or container."; exit 2; }
export TESTS=$(cd "$(dirname "$0")" && pwd) ROOT=$(cd "$(dirname "$0")/.." && pwd)
CACHE=$TESTS/.cache; export WORK=$TESTS/.work
PGBIN=${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}
[ -x "$PGBIN/initdb" ] || { echo "PostgreSQL server not found. Install it, or set PGBIN."; exit 2; }
for port in 55432 54398 54399 3001 5174 5175 465 443; do
  if (exec 3<>/dev/tcp/127.0.0.1/$port) 2>/dev/null; then echo "Port $port is in use. Stop that program first."; exit 2; fi
done
rm -rf "$WORK"; mkdir -p "$CACHE" "$WORK/shots"; cd "$WORK"
PGDATA_DIR=$(mktemp -d /var/tmp/udbhav-tests.XXXXXX); chown postgres "$PGDATA_DIR"
HOSTS_MARK="# udbhav-tests"; PIDS=()
cleanup() {
  [ ${#PIDS[@]} -gt 0 ] && kill "${PIDS[@]}" 2>/dev/null
  su postgres -c "$PGBIN/pg_ctl -D $PGDATA_DIR -m immediate stop" >/dev/null 2>&1
  rm -rf "$PGDATA_DIR"
  grep -v "$HOSTS_MARK" /etc/hosts > "$WORK/hosts" && cat "$WORK/hosts" > /etc/hosts
}
trap cleanup EXIT; trap 'exit 130' INT TERM

# ---- tools (downloaded once into tests/.cache)
[ -d "$ROOT/node_modules/vite" ] || { echo "Run npm ci in the project folder first."; exit 2; }
[ -d "$TESTS/node_modules/deno" ] || (cd "$TESTS" && npm ci --no-audit --no-fund) || exit 2
export DENO=$TESTS/node_modules/.bin/deno DENO_NO_PACKAGE_JSON=1 DENO_NO_UPDATE_CHECK=1
if [ ! -x "$CACHE/postgrest" ]; then
  V=12.2.3; SUM=9f71269e61ac3a940281e93ff415760f5957e430e475ba4c3889f3ede7d5527c
  curl -fsSL -o "$CACHE/p.tar.xz" "https://github.com/PostgREST/postgrest/releases/download/v$V/postgrest-v$V-linux-static-x64.tar.xz" &&
    echo "$SUM  $CACHE/p.tar.xz" | sha256sum -c --quiet && tar -xJf "$CACHE/p.tar.xz" -C "$CACHE" || exit 2
fi
[ -x "$CACHE/venv/bin/python" ] || { python3 -m venv "$CACHE/venv" && "$CACHE/venv/bin/pip" -q --disable-pip-version-check install -r "$ROOT/certificates-worker/requirements.txt"; } || exit 2
FUNCTIONS=("$ROOT"/supabase/functions/*/index.ts)
DENO_TLS_CA_STORE=system,mozilla "$DENO" cache --quiet --node-modules-dir=none "${FUNCTIONS[@]}" || exit 2

# ---- keys made for this run; none is a real credential
printf 'subjectAltName=DNS:smtp.gmail.com' > ext
{ openssl req -x509 -newkey rsa:2048 -nodes -keyout ca.key -out ca.pem -days 2 -subj "/CN=udbhav test CA"
  openssl req -newkey rsa:2048 -nodes -keyout k.pem -out csr -subj /CN=smtp.gmail.com
  openssl x509 -req -in csr -CA ca.pem -CAkey ca.key -CAcreateserial -out c.pem -days 2 -extfile ext
  printf 'subjectAltName=DNS:www.googleapis.com,DNS:oauth2.googleapis.com' > ext
  openssl req -newkey rsa:2048 -nodes -keyout google.key -out csr -subj /CN=www.googleapis.com
  openssl x509 -req -in csr -CA ca.pem -CAkey ca.key -CAcreateserial -out google.pem -days 2 -extfile ext; } 2>/dev/null
SECRET=local-test-secret-local-test-secret-123
token() { NODE_PATH=$TESTS/node_modules node -e "console.log(require('jsonwebtoken').sign({role:'$1'},'$SECRET'))"; }
token anon > anon; token service_role > svc
export ANON=$(cat anon) SERVICE=$(cat svc)
echo 'GMAIL_USERNAME=u@gmail.com GMAIL_APP_PASSWORD=goodpassword1234 WORKER_URL=http://127.0.0.1:8099 WORKER_SECRET=ws GOOGLE_DRIVE_CLIENT_ID=test-client GOOGLE_DRIVE_CLIENT_SECRET=test-secret GOOGLE_DRIVE_REFRESH_TOKEN=test-refresh' > fnenv
cp "$TESTS/support/sample.png" contact.png; cp "$TESTS/support/sample.png" px.png
printf "%s $HOSTS_MARK\n" '127.0.0.1 smtp.gmail.com' '127.0.0.1 challenges.cloudflare.com' '127.0.0.2 www.googleapis.com oauth2.googleapis.com' >> /etc/hosts

# ---- database with the real migrations
su postgres -c "$PGBIN/initdb -D $PGDATA_DIR -A trust -E UTF8 --locale=C.UTF-8" >/dev/null &&
  su postgres -c "$PGBIN/pg_ctl -D $PGDATA_DIR -o '-p 55432 -k $PGDATA_DIR -c listen_addresses=127.0.0.1' -l $PGDATA_DIR/log -w start" >/dev/null || exit 2
SQL="$PGBIN/psql -h 127.0.0.1 -p 55432 -U postgres -v ON_ERROR_STOP=1 -q"
export PGOPTIONS="-c client_min_messages=warning"
$SQL -c 'create database udb' && $SQL -d udb -f "$TESTS/support/prelude.sql" || exit 2
for file in "$ROOT"/supabase/migrations/*.sql; do $SQL -d udb -1 -f "$file" || { echo "Migration failed: $file"; exit 1; }; done

# Round 2 payments are open for the suites; the two round2 suites also close them.
$SQL -d udb -c "insert into homepage_feature(id,round2_payment_open,round2_upi_id,round2_upi_name) values(1,true,'round2-only@example','Round Two') on conflict(id) do update set round2_payment_open=true,round2_upi_id=excluded.round2_upi_id,round2_upi_name=excluded.round2_upi_name" || exit 2

# ---- API, functions, fake Gmail, certificate worker, website
PGRST_DB_URI=postgres://authenticator:x@127.0.0.1:55432/udb PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_JWT_SECRET=$SECRET \
  PGRST_SERVER_PORT=3001 PGRST_DB_MAX_ROWS=1000 "$CACHE/postgrest" > pgrst.log 2>&1 & PIDS+=($!)
MAP=; port=9100
for file in "${FUNCTIONS[@]}"; do
  name=$(basename "$(dirname "$file")"); port=$((port + 1)); MAP="$MAP\"$name\":$port,"
  env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy -u TURNSTILE_SECRET_KEY DENO_CERT="$WORK/ca.pem" DENO_SERVE_ADDRESS=tcp:127.0.0.1:$port \
    SUPABASE_URL=http://127.0.0.1:54399 SUPABASE_ANON_KEY="$ANON" SUPABASE_SERVICE_ROLE_KEY="$SERVICE" $(cat fnenv) \
    "$DENO" run -A --node-modules-dir=none --no-check "$file" > "fn-$name.log" 2>&1 & PIDS+=($!)
done
FN="{${MAP%,}}" node "$TESTS/support/gateway.js" > gateway.log 2>&1 & PIDS+=($!)
node "$TESTS/support/smtp.js" > smtp.log 2>&1 & PIDS+=($!)
node "$TESTS/support/google.js" > google.log 2>&1 & PIDS+=($!)
env $(grep -o 'GMAIL[A-Z_]*=[^ ]*' fnenv) PORT=8099 HOST=127.0.0.1 WORKER_SECRET=ws PYTHONDONTWRITEBYTECODE=1 \
  CERTIFICATE_TEMPLATE_PATH="$TESTS/support/sample.png" "$CACHE/venv/bin/python" "$TESTS/support/worker.py" > worker.log 2>&1 & PIDS+=($!)
build() { (cd "$ROOT" && VITE_UNKNOWN_SETTING=not-for-visitors VITE_SUPABASE_URL=http://127.0.0.1:54399 VITE_SUPABASE_ANON_KEY="$ANON" VITE_TURNSTILE_SITE_KEY=$2 VITE_PAYMENT_QR_IMAGE= \
  VITE_PAYMENT_INSTRUCTIONS= VITE_PAYMENT_UPI_ID=test-only@example VITE_PAYMENT_UPI_NAME="Test Only" VITE_WHATSAPP_LEADERS_URL=https://chat.whatsapp.com/TESTLEADERS VITE_WHATSAPP_MEMBERS_URL= VITE_EVENT_START= npx vite build --outDir "$WORK/$1" --emptyOutDir > "$WORK/$1.log" 2>&1) || { cat "$1.log"; exit 1; }; }
build site ""; build site-captcha site-test
DIST=$WORK/site P=5174 node "$TESTS/support/site.js" & PIDS+=($!)
DIST=$WORK/site-captcha P=5175 node "$TESTS/support/site.js" & PIDS+=($!)
for _ in $(seq 60); do
  curl -s -m 2 -X POST -H 'content-type: application/json' -H "authorization: Bearer $ANON" -d '{"action":"home_buttons"}' \
    http://127.0.0.1:54399/functions/v1/public-content | grep -q '"ok":true' && break; sleep 0.5
done; sleep 1

# ---- suites: file, expected number of checks. Fewer means one stopped early.
ONLY=" $* "
suite() { local log=${1//\//-}.log
  [ "$ONLY" = "  " ] || [[ "$ONLY" = *" $1 "* ]] || return 0
  timeout 240 node "$TESTS/$1.js" > "$log" 2>&1; local code=$? p f
  p=$(grep -c '^PASS' "$log"); f=$(grep -cE '^(FAIL|STOP|CRASH)' "$log")
  if [ "$f" = 0 ] && [ "$p" = "$2" ] && [ $code = 0 ]; then echo "ok      $1  $p/$2"; else echo "FAILED  $1  $p/$2 (exit $code)"; grep -E '^(FAIL|STOP|CRASH)' "$log" | cut -c1-400; fi | tee -a results; }
export EXPECT=sent CERT=1 VE=verifier$(date +%s)@test.local
suite backend/auth-access 31; suite backend/access-matrix 39
(suite backend/migration-0013 38; suite backend/migration-0014 12; suite backend/migration-0015 14; suite backend/migration-0017 9; suite backend/migration-0020 18) & MIG=$!
suite backend/core 104; suite backend/operations 153; suite backend/roles 144; suite backend/corrections 41; suite backend/task-board 92; suite backend/admin-content 27; suite backend/privacy-policy 24; suite backend/whatsapp-links 21; suite backend/round2-settings 17; suite backend/unique-registration 32; suite backend/tshirts 20; suite backend/security-fixes 113; suite backend/ppt-submission 116
wait $MIG
suite browser/downloads 3
$SQL -d udb -c "update homepage_feature set task_board_visible=false,sample_ppt_visible=false" \
  -c "with u as (insert into auth.users(email,password) values('wizc@test.local','password1') returning id) insert into lab_tech_leads(user_id,email,full_name) select id,'wizc@test.local','Wizard Coord' from u"
A=(); (suite browser/task-board 32; suite browser/home-buttons 20) & A+=($!)
suite browser/registration-admin 59 & A+=($!)
(suite browser/tshirts 24; suite browser/public-site 55) & A+=($!)
wait "${A[@]}"; A=()
# mobile signs in with the account made by verifier, which also decides payments.
(suite browser/verifier 40; suite browser/mobile 60 & suite browser/ppt-submission 50; wait) & A+=($!)
(suite browser/payment-step 18; suite browser/round2-qr 12; suite browser/whatsapp-links 9; suite browser/corrections 19; suite browser/terminology 6; suite browser/privacy-policy 15; suite browser/site-quality 23; suite browser/auth-session 8; suite browser/unique-registration 10; suite browser/security-fixes 18; suite browser/captcha 9; suite browser/gallery 18) & A+=($!)
wait "${A[@]}"
UNIT=$("$DENO" test --allow-env --allow-read --node-modules-dir=none --no-check "$ROOT/supabase/functions/_shared/" 2>&1); echo "$UNIT" > unit.log
if echo "$UNIT" | grep -q '| 0 failed'; then echo "ok      unit tests  $(echo "$UNIT" | grep -oE '[0-9]+ passed')"; else echo "FAILED  unit tests"; fi | tee -a results
echo; echo "Logs and screenshots: tests/.work"
if grep -q '^FAILED' results; then echo "SOME CHECKS FAILED"; exit 1; fi
awk '{split($3,n,"/"); if ($2 ~ /^(backend|browser)/) s+=n[1]} END {print "ALL PASSED: " s " backend and browser checks, plus the unit tests"}' results
