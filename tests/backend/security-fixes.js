// Regression checks for C3, H1, H3, H4, H5 and H6. Run after operations.
const { q, fs, AN, B, ok, fn, login, reg, today, summary } = require("./lib");
let k = (Date.now() + 5e7) % 1e8;
const ip = (n, b, a, t) =>
  fetch(B + "/functions/v1/" + n, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      apikey: AN,
      authorization: "Bearer " + (t || AN),
      "cf-connecting-ip": a,
    },
    body: JSON.stringify(b),
  }).then(async (r) => ({
    s: r.status,
    j: await r.json(),
    h: r.headers.get("retry-after"),
  }));
const rest = async (p, t) => {
  const r = await fetch(B + "/rest/v1/" + p, {
    headers: { apikey: AN, authorization: "Bearer " + (t || AN) },
  });
  return { s: r.status, j: await r.json() };
};
const files = async () => (await (await fetch(B + "/_files")).json()).length;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const A = await login("admin@test.local"),
    L = await login("lead@test.local");
  let r;
  const M = async () =>
    (await fn("admin-api", { action: "overview" }, A)).j.metrics;
  const pay = (id, action, x = {}) =>
    fn("admin-payment", { action, paymentId: id, ...x }, A);
  const yes = (a) => ({
    receiptConfirmed: true,
    receivedAmount: a,
    receivedOn: today,
  });
  const pid = async (c, n) =>
    (
      await q(
        "select p.id from payments p join teams t on t.id=p.team_id where t.team_id=$1 and round=$2",
        [c, n],
      )
    )[0]?.id;
  const n = async () => (await q("select count(*)::int c from teams"))[0].c;
  // C3
  const tok = (
    await fn("generate-team-id", { teamName: "Lost Answer", teamSize: 4 })
  ).j;
  const b = reg();
  b.team.claimToken = tok.claimToken;
  const first = await fn("submit-registration", b);
  const id = first.j.teamId;
  const f0 = await files(),
    n0 = await n();
  r = await fn("submit-registration", b);
  ok(
    "C3 same submission again → same Team ID",
    first.s === 200 &&
      id === tok.teamId &&
      r.s === 200 &&
      r.j.teamId === id &&
      r.j.paymentStatus === "under_review",
    r,
  );
  const nt = structuredClone(b);
  delete nt.team.claimToken;
  nt.payment.transactionId = b.payment.transactionId.replace(
    /(\d{4})(?=\d)/g,
    "$1 ",
  );
  nt.members.forEach((m) => (m.email = m.email.toUpperCase()));
  r = await fn("submit-registration", nt);
  ok("C3 also without the token, spaced UTR, other case", r.j.teamId === id, r);
  r = await Promise.all([...Array(5)].map(() => fn("submit-registration", b)));
  ok(
    "C3 five repeats at once → same ID",
    r.every((x) => x.j.teamId === id),
    r,
  );
  ok(
    "C3 repeats leave no extra team or file",
    (await n()) === n0 && (await files()) === f0,
    [n0, await n(), f0, await files()],
  );
  const nb = reg();
  r = await Promise.all([...Array(5)].map(() => fn("submit-registration", nb)));
  ok(
    "C3 double click on a new registration → one team, one ID",
    r.every((x) => x.s === 200) &&
      new Set(r.map((x) => x.j.teamId)).size === 1 &&
      (await n()) === n0 + 1,
    r.map((x) => [x.s, x.j]),
  );
  const other = reg({ txn: b.payment.transactionId });
  r = await fn("submit-registration", other);
  ok(
    "C3 another team with that UTR → 409, no Team ID",
    r.s === 409 && !JSON.stringify(r.j).includes("UDB27-T"),
    r,
  );
  const one = structuredClone(b);
  one.members[3].registrationNumber = "CHANGED1";
  r = await fn("submit-registration", one);
  ok(
    "C3 one different member → 409",
    r.s === 409 && !JSON.stringify(r.j).includes("UDB27-T"),
    r,
  );
  const em = b.members[0].email,
    utr = b.payment.transactionId;
  r = await fn("get-registration", {
    transactionId: utr.slice(0, 4) + "-" + utr.slice(4),
    email: em,
  });
  ok("C3 Team ID found by UTR and leader email", r.j.team?.teamId === id, r);
  ok(
    "C3 lookup shows no contact details",
    !/@|98765/.test(JSON.stringify(r.j)),
    r,
  );
  for (const [k2, x, s] of [
    ["wrong email", { transactionId: utr, email: "x@y.zz" }, 404],
    [
      "another member email",
      { transactionId: utr, email: b.members[1].email },
      404,
    ],
    ["unknown UTR", { transactionId: "999999999991", email: em }, 404],
    ["junk UTR", { transactionId: { a: 1 }, email: em }, 404],
    ["no email", { transactionId: utr }, 400],
  ]) {
    r = await fn("get-registration", x);
    ok("C3 lookup, " + k2 + " → " + s, r.s === s, r);
  }
  // C3: someone else trying to get this Team ID
  {
    const mine = reg(),
      me = await fn("submit-registration", mine);
    const mail = mine.members[0].email,
      ref = mine.payment.transactionId;
    for (const [n, x] of [
      ["own UTR with the victim email", { transactionId: ref, email: em }],
      ["victim UTR with own email", { transactionId: utr, email: mail }],
      ["victim Team ID with own email", { teamId: id, email: mail }],
      ["wildcards", { transactionId: utr, email: "%" }],
      ["wildcard Team ID", { teamId: "UDB27-T-%", email: em }],
      ["a list of emails", { transactionId: utr, email: [em] }],
      ["a filter as Team ID", { teamId: { neq: "" }, email: em }],
      ["part of the UTR", { transactionId: utr.slice(0, 8), email: em }],
    ]) {
      r = await fn("get-registration", x);
      ok(
        "C3 attack, " + n + " → nothing",
        [400, 404].includes(r.s) && !JSON.stringify(r.j).includes("UDB27-T"),
        r,
      );
    }
    const steal = reg({ txn: utr });
    steal.members[0].email = em;
    r = await fn("submit-registration", steal);
    ok(
      "C3 attack, victim UTR and leader email with other students → 409, no Team ID",
      r.s === 409 && !JSON.stringify(r.j).includes("UDB27-T"),
      r,
    );
    const tk = reg();
    tk.team.claimToken = tok.claimToken;
    r = await fn("submit-registration", tk);
    ok(
      "C3 attack, reusing the victim claim token never returns the victim Team ID",
      r.j.teamId !== id && me.j.teamId !== id,
      r,
    );
  }
  // H1
  const p1 = await pid(id, 1);
  const tid = (await q("select id from teams where team_id=$1", [id]))[0].id;
  const R2 = () =>
    fn("submit-round2-payment", {
      teamId: id,
      email: em,
      payment: {
        ...b.payment,
        transactionId: "2" + String(++k).padStart(11, "0"),
      },
    });
  r = await R2();
  ok("H1 unpaid, unselected → 403", r.s === 403, r);
  await pay(p1, "approve", yes(200));
  r = await R2();
  ok(
    "H1 verified payment alone does not select a team",
    r.s === 403 &&
      !(await q("select shortlisted_at s from teams where id=$1", [tid]))[0].s,
    r,
  );
  const sel = (v) =>
    fn("admin-api", { action: "team_shortlist", id: tid, shortlisted: v }, A);
  const evalu = (st) =>
    fn(
      "admin-api",
      {
        action: "evaluation_save",
        teamId: tid,
        status: st,
        score: 80,
        recommended: true,
      },
      A,
    );
  r = await sel(true);
  ok(
    "H1 cannot be selected before the evaluation",
    r.s === 409 && /evaluation/.test(r.j.error),
    r,
  );
  await fn(
    "admin-api",
    {
      action: "submission_save",
      teamId: tid,
      externalUrl: "https://x.example/p",
    },
    A,
  );
  await evalu("in_review");
  r = await sel(true);
  ok("H1 evaluation still open → cannot be selected", r.s === 409, r);
  await evalu("completed");
  r = await R2();
  ok("H1 evaluated but not selected → 403", r.s === 403, r);
  r = await fn(
    "admin-api",
    { action: "team_shortlist", id: tid, shortlisted: true },
    L,
  );
  ok("H1 lead cannot select", r.s === 403, r);
  r = await sel(true);
  ok("H1 admin selects", r.s === 200, r);
  await evalu("in_review");
  r = await R2();
  const lk = await fn("get-registration", { teamId: id, email: em });
  ok(
    "H1 evaluation reopened → closed again",
    r.s === 403 && lk.j.team.round2Open === false,
    [r, lk],
  );
  await evalu("completed");
  ok(
    "H1 lookup says open",
    (await fn("get-registration", { teamId: id, email: em })).j.team
      .round2Open === true,
  );
  r = await pay(p1, "reopen", { overrideReason: "bank check" });
  const f1 = await files();
  r = await R2();
  ok(
    "H1 Round 1 reopened → Round 2 refused",
    r.s === 403 && /verified/.test(r.j.error),
    r,
  );
  await pay(p1, "reject", {
    reason: "not received",
    reasonCode: "Payment not received",
  });
  r = await R2();
  ok(
    "H1 Round 1 rejected → Round 2 refused, nothing stored",
    r.s === 403 && !(await pid(id, 2)) && (await files()) === f1,
    r,
  );
  r = await fn("submit-registration", b);
  ok(
    "C3 repeat after rejection reports the real status",
    r.j.teamId === id && r.j.paymentStatus === "rejected",
    r,
  );
  r = await fn("submit-round2-payment", {
    round: 1,
    teamId: id,
    email: em,
    payment: {
      ...b.payment,
      transactionId: "3" + String(++k).padStart(11, "0"),
    },
  });
  ok("H1 a rejected Round 1 cannot be sent again", r.s === 409, r);
  await pay(p1, "approve", { ...yes(200), overrideReason: "found it" });
  r = await R2();
  ok(
    "H1 verified again → Round 2 accepted",
    r.s === 200 && r.j.amount === 3200,
    r,
  );
  r = await fn("submit-round2-payment", {
    teamId: id,
    email: em,
    amount: 1,
    payment: {
      ...b.payment,
      amount: 1,
      transactionId: "SBIN32" + String(++k).padStart(10, "0"),
    },
  });
  ok("Round 2 second payment refused", r.s === 409, r);
  const p2 = await pid(id, 2);
  await evalu("in_review");
  r = await pay(p2, "approve", yes(3200));
  ok(
    "H1 database refuses approval while not eligible",
    r.s === 422 &&
      (await q("select payment_status s from payments where id=$1", [p2]))[0]
        .s === "under_review",
    r,
  );
  r = await pay(p2, "request_correction", {
    reason: "x",
    reasonCode: "Screenshot unclear",
  });
  ok("H1 correction still possible", r.s === 200, r);
  r = await R2();
  ok("H1 correction cannot be sent while not eligible", r.s === 403, r);
  await evalu("completed");
  r = await R2();
  ok("H1 correction sent once eligible", r.s === 200, r);
  r = await pay(p2, "approve", yes(3200));
  ok("Round 2 approved", r.s === 200, r);
  const bare = await fn("submit-registration", reg());
  let dbe;
  try {
    await q(
      "insert into payments(team_id,transaction_id,amount,round,payment_status) select id,'499999999999',3200,2,'under_review' from teams where team_id=$1",
      [bare.j.teamId],
    );
  } catch (e) {
    dbe = e.message;
  }
  ok(
    "H1 direct database insert refused",
    /TEAM_NOT_SHORTLISTED/.test(dbe),
    dbe,
  );
  r = await fetch(B + "/rest/v1/rpc/round2_eligible", {
    method: "POST",
    headers: {
      apikey: AN,
      authorization: "Bearer " + L,
      "content-type": "application/json",
    },
    body: JSON.stringify({ p_team: tid }),
  });
  ok(
    "H1 eligibility function is not public",
    [401, 403, 404].includes(r.status),
    r.status,
  );
  // H3
  const task = await fn(
    "coordinator-api",
    { action: "task_create", title: "t" },
    L,
  );
  for (const t of [
    "tasks",
    "sample_ppt",
    "homepage_feature",
    "request_limits",
  ]) {
    r = await rest(t + "?select=*");
    ok("H3 public key refused on " + t, r.s === 401 || r.s === 403, r);
  }
  r = await rest("tasks?select=submitted_by_email,status", L);
  const own = (
    await q(
      "select count(*)::int c from tasks where lead_id=(select id from lab_tech_leads where email='lead@test.local')",
    )
  )[0].c;
  ok("H3 lead sees only own tasks", r.s === 200 && r.j.length === own, [
    r,
    own,
  ]);
  r = await rest("sample_ppt?select=*", L);
  ok("H3 lead sees no PPT rows", r.s === 200 && r.j.length === 0, r);
  r = await rest("tasks?select=id", A);
  const all = (await q("select count(*)::int c from tasks"))[0].c;
  ok("H3 admin still reads tasks", r.j.length === all && all > 0, [
    r.j.length,
    all,
  ]);
  r = await rest("request_limits?select=*", A);
  ok("H3 even admins cannot read the limiter", r.s === 403, r);
  r = await fn("public-content", { action: "tasks" });
  ok(
    "H3 website still gets tasks, without staff data",
    r.s === 200 &&
      r.j.tasks.length > 0 &&
      !/@|_by|path/.test(JSON.stringify(Object.keys(r.j.tasks[0]))),
    r,
  );
  r = await fetch(B + "/rest/v1/rpc/take_request", {
    method: "POST",
    headers: {
      apikey: AN,
      authorization: "Bearer " + AN,
      "content-type": "application/json",
    },
    body: JSON.stringify({ p_key: "x", p_limit: 1, p_window_seconds: 1 }),
  });
  ok(
    "H5 public key cannot call the limiter",
    [401, 403, 404].includes(r.status),
    r.status,
  );
  await q(
    "insert into auth.users(email,password) values('plain@test.local','password1') on conflict do nothing",
  );
  const N = await login("plain@test.local"),
    V = await login(
      (
        await q(
          "select email from payment_verifiers where is_active and revoked_at is null limit 1",
        )
      )[0]?.email || "none",
    );
  for (const [w, tk] of [
    ["signed-in stranger", N],
    ["payment verifier", V],
  ]) {
    ok("H3 login works for " + w, !!tk);
    for (const t of ["tasks", "sample_ppt", "homepage_feature"]) {
      r = await rest(t + "?select=*", tk);
      ok(
        "H3 " + w + " gets nothing from " + t,
        !Array.isArray(r.j) || r.j.length === 0,
        r,
      );
    }
  }
  for (const m of ["POST", "PATCH", "DELETE"]) {
    const x = await fetch(B + "/rest/v1/tasks?id=not.is.null", {
      method: m,
      headers: {
        apikey: AN,
        authorization: "Bearer " + L,
        "content-type": "application/json",
      },
      body: JSON.stringify({ title: "hacked" }),
    });
    ok("H3 lead cannot " + m + " tasks directly", x.status >= 400, x.status);
  }
  const sp = (
      await q(
        "select count(*)::int c from pg_policies where schemaname='storage'",
      )
    )[0].c,
    pb = (await q("select id from storage.buckets where public")).length;
  ok("H3 no storage policy, no public bucket", sp === 0 && pb === 0, [sp, pb]);
  const td = (
    await q(
      "select id from tasks where status in ('approved','published') limit 1",
    )
  )[0].id;
  await q(
    "update tasks set attachment_path='sec/ret.pdf',attachment_name='Guide.pdf',start_date=null,end_date=null where id=$1",
    [td],
  );
  await fetch(B + "/storage/v1/object/task-attachments/sec/ret.pdf", {
    method: "POST",
    headers: { "content-type": "text/html" },
    body: "<b>x</b>",
  });
  r = await fetch(B + "/functions/v1/public-content", {
    method: "POST",
    headers: { apikey: AN, "content-type": "application/json" },
    body: JSON.stringify({ action: "task_attachment_download", id: td }),
  });
  const bt = await r.text();
  ok(
    "H3 attachment sent without storage path, always as a download",
    r.status === 200 &&
      bt === "<b>x</b>" &&
      r.headers.get("content-type") === "application/octet-stream" &&
      r.headers.get("content-disposition") === "attachment",
    [r.status, bt],
  );
  const pub = JSON.stringify(
    (await fn("public-content", { action: "tasks" })).j,
  );
  ok(
    "H3 public tasks hold no email, path or user id",
    !/@|sec\/ret|_by|lead_id|rejection/.test(pub),
    pub.slice(0, 300),
  );
  // H4
  const sw = (v) =>
    fn(
      "admin-api",
      { action: "home_button_visibility", button: "samplePpt", visible: v },
      A,
    );
  await sw(true);
  r = await fn("public-content", { action: "ppt" });
  const deck = r.j.ppt?.id;
  const dl = (x = {}) =>
    fetch(B + "/functions/v1/public-content", {
      method: "POST",
      headers: { apikey: AN, "content-type": "application/json" },
      body: JSON.stringify({ action: "ppt_download", ...x }),
    });
  r = await dl({ id: deck });
  const by = await r.arrayBuffer();
  ok(
    "H4 on: file itself is sent, no storage link",
    !!deck &&
      r.status === 200 &&
      by.byteLength > 0 &&
      r.headers.get("cache-control") === "no-store" &&
      !r.headers.get("location"),
    r.status,
  );
  await sw(false);
  r = await fn("public-content", { action: "ppt" });
  const d = [
    await fn("public-content", { action: "ppt_download", id: deck }),
    await fn("public-content", { action: "ppt_download" }),
  ];
  ok(
    "H4 off: page empty, both downloads 404",
    r.j.ppt === null && d.every((x) => x.s === 404 && !x.j.url),
    [r, d],
  );
  r = await fn("admin-api", { action: "ppt_download_url", id: deck }, A);
  ok(
    "H4 off: admin still opens the file, nothing deleted",
    r.s === 200 && !!r.j.url,
    r,
  );
  r = await fn("admin-api", { action: "ppt_download_url", id: deck });
  ok("H4 public cannot use the admin link action", [401, 403].includes(r.s), r);
  r = await fn("admin-api", {
    action: "home_button_visibility",
    button: "samplePpt",
    visible: true,
  });
  ok("H4 public cannot switch it on", [401, 403].includes(r.s), r);
  await sw(true);
  ok("H4 on again: back", (await dl()).status === 200);
  await q("update homepage_feature set sample_ppt_visible=false");
  ok("H4 off again: stops at once", (await dl()).status === 404);
  await sw(true);
  await q("revoke select on homepage_feature from service_role");
  r = await dl();
  const pg0 = await fn("public-content", { action: "ppt" });
  await q("grant select on homepage_feature to service_role");
  ok("H4 setting unreadable → closed", r.status === 404 && !pg0.j.ppt, [
    r.status,
    pg0,
  ]);
  await sw(false);
  // H5
  const a = "203.0.113." + (k % 250);
  let c = {};
  for (let i = 0; i < 7; i++)
    for (const x of await Promise.all(
      [...Array(10)].map(() =>
        ip("generate-team-id", { teamName: "Flood", teamSize: 4 }, a),
      ),
    )) {
      c[x.s] = (c[x.s] || 0) + 1;
      r = x;
    }
  ok(
    "H5 70 IDs from one address, 10 at a time: 60 given, 10 refused",
    c[200] === 60 && c[429] === 10 && r.h === "600",
    [c, r],
  );
  r = await ip(
    "generate-team-id",
    { teamName: "Neighbour", teamSize: 4 },
    "198.51.100.7",
  );
  ok("H5 another address is not affected", r.s === 200, r);
  r = await ip("submit-registration", reg(), a);
  ok("H5 the same address can still register", r.s === 200, r);
  c = {};
  for (let i = 0; i < 6; i++)
    for (const x of await Promise.all(
      [...Array(10)].map((_, j) =>
        ip(
          "get-registration",
          { teamId: "UDB27-T-" + (5000 + i * 10 + j), email: em },
          a,
        ),
      ),
    ))
      c[x.s] = (c[x.s] || 0) + 1;
  ok("H5 Team ID guessing stops at 50", c[404] === 50 && c[429] === 10, c);
  r = await ip(
    "submit-round2-payment",
    { teamId: "UDB27-T-1001", email: "q@q.qq" },
    a,
  );
  ok("H5 guessing through the payment form stops too", r.s === 429, r);
  c = {};
  for (let i = 0; i < 8; i++)
    for (const x of await Promise.all(
      [...Array(10)].map(() =>
        ip("get-registration", { teamId: id, email: em }, "198.51.100.8"),
      ),
    ))
      c[x.s] = (c[x.s] || 0) + 1;
  ok("H5 80 correct status checks are never limited", c[200] === 80, c);
  {
    const c = {};
    for (const x of await Promise.all(
      [...Array(12)].map((_, i) =>
        fetch(B + "/functions/v1/generate-team-id", {
          method: "POST",
          headers: {
            apikey: AN,
            "content-type": "application/json",
            "cf-connecting-ip": a,
            "x-forwarded-for": "9.9.9." + i,
            "x-real-ip": "9.9.8." + i,
          },
          body: JSON.stringify({ teamName: "Spoof", teamSize: 4 }),
        }),
      ),
    ))
      c[x.status] = (c[x.status] || 0) + 1;
    ok("H5 invented x-forwarded-for headers change nothing", c[429] === 12, c);
  }
  await q("update request_limits set hits=595 where key='team_id:everyone'");
  {
    const c = {};
    for (const x of await Promise.all(
      [...Array(20)].map((_, i) =>
        ip(
          "generate-team-id",
          { teamName: "Swarm", teamSize: 4 },
          "192.0.2." + i,
        ),
      ),
    ))
      c[x.s] = (c[x.s] || 0) + 1;
    ok(
      "H5 many addresses at once stop at the total: 5 given, 15 refused",
      c[200] === 5 && c[429] === 15,
      c,
    );
  }
  r = await fn("generate-team-id", { teamName: "No address", teamSize: 4 });
  ok("H5 a request without an address meets the total too", r.s === 429, r);
  await q("delete from request_limits where key='team_id:everyone'");
  r = await fn("generate-team-id", { teamName: "No address", teamSize: 4 });
  ok("H5 and works below it", r.s === 200, r);
  r = await fn("admin-api", { action: "operations" }, A);
  const svc = Object.fromEntries(r.j.services.map((s) => [s.id, s]));
  ok(
    "H5 operations: limits on, CAPTCHA honestly shown as off",
    svc.request_limits.status === "warning" &&
      /Total limit only/.test(svc.request_limits.detail) &&
      svc.captcha.detail === "Off: not configured",
    svc,
  );
  r = await ip("admin-api", { action: "operations" }, "192.0.2.200", A);
  ok(
    "H5 operations confirms a visitor address",
    r.j.services.find((s) => s.id === "request_limits").status === "healthy",
    r.j.services,
  );
  const lim = await q("select * from request_limits");
  ok(
    "H5 no raw address is stored",
    lim.length > 0 &&
      !JSON.stringify(lim).includes("203.0.113") &&
      !JSON.stringify(lim).includes("198.51"),
    lim,
  );
  await q("update request_limits set window_start=now()-interval '11 minutes'");
  r = await ip("generate-team-id", { teamName: "Later", teamSize: 4 }, a);
  ok("H5 open again after 10 minutes", r.s === 200, r);
  // H6
  for (const t of [
    "abcd996",
    "my payment done",
    "MYPAYMENTDONE123",
    "41234567890",
    "111111111111",
  ]) {
    r = await fn("submit-registration", reg({ txn: t }));
    ok("H6 refused: " + t, r.s === 422, r);
  }
  const g = reg();
  const raw = g.payment.transactionId;
  g.payment.transactionId =
    raw.slice(0, 4) + "-" + raw.slice(4, 8) + " " + raw.slice(8);
  r = await fn("submit-registration", g);
  ok(
    "H6 stored as 12 plain digits",
    (
      await q(
        "select transaction_id x from payments p join teams t on t.id=p.team_id where t.team_id=$1",
        [r.j.teamId],
      )
    )[0].x === raw,
    r,
  );
  r = await fn("submit-registration", reg({ txn: raw }));
  ok("H6 the same reference again → 409", r.s === 409, r);
  for (const v of [
    raw.replace(/(\d{4})(?=\d)/g, "$1-"),
    raw.replace(/(\d{4})(?=\d)/g, "$1 "),
    raw.replace(/(\d{4})(?=\d)/g, "$1."),
    raw.slice(0, 5) + "\u200b" + raw.slice(5),
    "UTR: " + raw,
    "UPI Ref No. " + raw,
    [...raw].map((c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0)).join(""),
  ]) {
    r = await fn("submit-registration", reg({ txn: v }));
    ok("H6 disguised duplicate → 409: " + JSON.stringify(v), r.s === 409, r);
  }
  const neft = "HDFCN" + String(++k).padStart(11, "0");
  r = await Promise.all(
    [
      neft,
      neft.toLowerCase(),
      neft.slice(0, 4) + "-" + neft.slice(4),
      neft.slice(0, 8) + " " + neft.slice(8),
    ].map((v) => fn("submit-registration", reg({ txn: v }))),
  );
  ok(
    "H6 four spellings of one NEFT reference at once → one team",
    r.filter((x) => x.s === 200).length === 1 &&
      r.filter((x) => x.s === 409).length === 3,
    r.map((x) => x.s),
  );
  r = await fn(
    "submit-registration",
    reg({ txn: "SBINR5" + String(++k).padStart(16, "2") }),
  );
  ok(
    "H6 RTGS accepted, still waiting for a reviewer",
    r.s === 200 &&
      r.j.paymentStatus === "under_review" &&
      r.j.registrationStatus === "pending_payment",
    r,
  );
  {
    const o = reg(),
      x = await fn("submit-registration", o);
    await q(
      "update payments set transaction_id=$2 where team_id=(select id from teams where team_id=$1)",
      [
        x.j.teamId,
        o.payment.transactionId.slice(0, 4) +
          "-" +
          o.payment.transactionId.slice(4),
      ],
    );
    r = await fn("submit-registration", reg({ txn: o.payment.transactionId }));
    ok(
      "H6 an old row saved with a dash still blocks the duplicate",
      r.s === 409,
      r,
    );
  }
  r = await R2.call;
  const x2 = await fn("submit-round2-payment", {
    teamId: id,
    email: em,
    payment: { ...b.payment, transactionId: "paid 800 done" },
  });
  ok("H6 Round 2 uses the same rule", x2.s === 422, x2);
  // outage and missing migration
  await q("revoke select on teams from service_role");
  r = await fn("get-registration", { teamId: id, email: em });
  await q("grant select on teams to service_role");
  ok('an outage is a 500, not "not found"', r.s === 500, r);
  await q(
    "alter function take_request(text,integer,integer,boolean) rename to take_request_off",
  );
  await q("notify pgrst,'reload schema'");
  await wait(1500);
  r = await ip("generate-team-id", { teamName: "No limiter", teamSize: 4 }, a);
  ok("H5 without migration 0013 registration still works", r.s === 200, r);
  await q(
    "alter function take_request_off(text,integer,integer,boolean) rename to take_request",
  );
  const mig = fs.readFileSync(
    process.env.ROOT +
      "/supabase/migrations/0013_public_access_and_request_limits.sql",
    "utf8",
  );
  const before = JSON.stringify(
    await q(
      "select (select count(*) from tasks) a,(select count(*) from sample_ppt) b,(select count(*) from homepage_feature) c,(select count(*) from request_limits) d",
    ),
  );
  await q(mig);
  ok(
    "migration 0013 can run twice and keeps every row",
    before ===
      JSON.stringify(
        await q(
          "select (select count(*) from tasks) a,(select count(*) from sample_ppt) b,(select count(*) from homepage_feature) c,(select count(*) from request_limits) d",
        ),
      ),
  );
  await q("notify pgrst,'reload schema'");
  console.log(summary());
  process.exit();
})().catch((e) => {
  console.log("STOP", e);
  process.exit(1);
});
