// Who may use admin-api and admin-payment, and what a caller without a working
// sign-in is told. Makes its own accounts, so it can run on its own.
const { pg, q, AN, B, ok, fn, login, summary } = require("./lib");
const jwt = require("jsonwebtoken");
const SECRET = "local-test-secret-local-test-secret-123";
const FNS = ["admin-api", "admin-payment"];
const STAFF = [...FNS, "email-admin", "certificate-api", "coordinator-api"];
const BODY = {
  "admin-api": { action: "overview" },
  "admin-payment": { action: "me" },
};
const call = (f, t) => fn(f, BODY[f] || { action: "me" }, t);
// The same check the admin page makes in the browser.
const ownRow = async (t) => {
  const r = await fetch(B + "/rest/v1/admin_users?select=user_id", {
    headers: { apikey: AN, authorization: "Bearer " + t },
  });
  return { s: r.status, rows: await r.json() };
};
const signOut = (t, scope) =>
  fetch(B + "/auth/v1/logout?scope=" + scope, {
    method: "POST",
    headers: { apikey: AN, authorization: "Bearer " + t },
  });
const raw = async (f, headers) => {
  const r = await fetch(B + "/functions/v1/" + f, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: "{}",
  });
  return { s: r.status, j: await r.json().catch(() => null) };
};

(async () => {
  const n = Date.now();
  const make = async (role) => {
    const email = `access-${role}-${n}@test.local`;
    const [{ id }] = await q(
      "insert into auth.users(email,password) values($1,'password1') returning id",
      [email],
    );
    return { id, email };
  };
  const [admin, verifier, lead, nobody] = [
    await make("admin"),
    await make("verifier"),
    await make("lead"),
    await make("nobody"),
  ];
  await q("insert into admin_users(user_id,email) values($1,$2)", [
    admin.id,
    admin.email,
  ]);
  await q(
    "insert into payment_verifiers(user_id,email,full_name) values($1,$2,'Access Verifier')",
    [verifier.id, verifier.email],
  );
  await q(
    "insert into lab_tech_leads(user_id,email,full_name) values($1,$2,'Access Lead')",
    [lead.id, lead.email],
  );

  // ---- each role
  const A = await login(admin.email);
  let r = await call("admin-api", A);
  ok("admin: admin-api 200", r.s === 200, r);
  r = await call("admin-payment", A);
  ok("admin: admin-payment 200", r.s === 200 && r.j.role === "admin", r);
  const V = await login(verifier.email);
  r = await call("admin-api", V);
  ok(
    "verifier: admin-api 403",
    r.s === 403 && r.j.error === "Admin access required.",
    r,
  );
  r = await call("admin-payment", V);
  ok(
    "verifier: admin-payment 200",
    r.s === 200 && r.j.role === "payment_verifier",
    r,
  );
  for (const [who, account] of [
    ["lead", lead],
    ["no role", nobody],
  ]) {
    const t = await login(account.email);
    for (const f of FNS) {
      r = await call(f, t);
      ok(who + ": " + f + " 403", r.s === 403, r);
    }
  }
  await q("update payment_verifiers set is_active=false where user_id=$1", [
    verifier.id,
  ]);
  r = await call("admin-payment", V);
  ok(
    "paused verifier: admin-payment 403",
    r.s === 403 && r.j.error === "Payment Verifier access required.",
    r,
  );

  // ---- no working sign-in: 401, never "access required"
  const claims = { sub: admin.id, role: "authenticated", email: admin.email };
  const bad = {
    "public key only": AN,
    "not a token": "nonsense",
    "wrong signature": jwt.sign(claims, "another-secret"),
    expired: jwt.sign({ ...claims, exp: 1 }, SECRET),
  };
  for (const f of FNS) {
    r = await raw(f, {});
    ok(f + ": no token 401", r.s === 401, r);
    for (const [name, t] of Object.entries(bad)) {
      r = await call(f, t);
      ok(f + ": " + name + " 401", r.s === 401, r);
    }
  }

  // ---- the reported failure: the database still says yes, the functions no
  const laptop = await login(admin.email);
  const phone = await login(admin.email);
  await signOut(phone, "local");
  r = await call("admin-api", laptop);
  ok("signing out on one device keeps the other", r.s === 200, r);
  await signOut(await login(admin.email), "global");
  r = await ownRow(laptop);
  ok(
    "ended session: admin_users still 200",
    r.s === 200 && r.rows.length === 1,
    r,
  );
  for (const f of STAFF) {
    r = await call(f, laptop);
    ok(
      f + ": ended session 401, asks to sign in",
      r.s === 401 && /sign in again/i.test(r.j.error),
      r,
    );
  }
  r = await call("admin-api", await login(admin.email));
  ok("signing in again restores access", r.s === 200, r);

  // ---- Supabase Auth itself failing is a server error, not "no access"
  for (const fault of ["down", "key"])
    for (const f of FNS) {
      r = await call(f, jwt.sign({ ...claims, fault }, SECRET));
      ok(f + ": auth service " + fault + " 500", r.s === 500, r);
    }
  // Later suites read the list of technical errors.
  await q("delete from system_events where message like 'Could not verify%'");
  console.log(summary());
  await pg.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
