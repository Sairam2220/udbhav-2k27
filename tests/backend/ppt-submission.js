// Know Your Status, PPT submission and its management. Run after security-fixes.
const {
  pg,
  q,
  fs,
  AN,
  B,
  ok,
  fn,
  login,
  png,
  pdf,
  reg,
  today,
  summary,
} = require("./lib");
const crypto = require("crypto"),
  path = require("path"),
  { spawn } = require("child_process");
const F = (n) => fs.readFileSync(path.join(__dirname, "../support/files", n));
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const drive = async (x = "") =>
  (await fetch("http://127.0.0.1:54398/" + x)).json();
const files = async () => (await drive()).filter((f) => f.size);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Team leader emails by Team ID. */
const LEADER = {};
const send = async (
  teamId,
  bytes,
  name = "Deck.pptx",
  { ip, url, type, email = LEADER[teamId] ?? "nobody@example.com" } = {},
) => {
  const f = new FormData();
  if (teamId !== undefined) f.append("teamId", teamId);
  if (email !== null) f.append("email", email);
  if (bytes)
    f.append(
      "file",
      new Blob([bytes], { type: type ?? "application/vnd.ms-powerpoint" }),
      name,
    );
  const r = await fetch(url ?? B + "/functions/v1/submit-ppt", {
    method: "POST",
    headers: {
      apikey: AN,
      authorization: "Bearer " + AN,
      ...(ip ? { "cf-connecting-ip": ip } : {}),
    },
    body: f,
  });
  return { s: r.status, j: await r.json().catch(() => null) };
};
const ask = async (name, body, ip) => {
  const r = await fetch(B + "/functions/v1/" + name, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      apikey: AN,
      authorization: "Bearer " + AN,
      "cf-connecting-ip": ip,
    },
    body: JSON.stringify(body),
  });
  return { s: r.status, j: await r.json(), h: r.headers.get("retry-after") };
};
const status = (teamId) =>
  fn("get-registration", { action: "payment_status", teamId });
const check = (teamId, email = LEADER[teamId] ?? "nobody@example.com") =>
  fn("submit-ppt", { action: "check", teamId, email });
const NO_MATCH =
  "This Team ID and Team Captain email do not match. Please check both and try again.";
(async () => {
  const A = await login("admin@test.local"),
    L = await login("lead@test.local");
  let r;
  const as = (t, action, x = {}) => fn("admin-api", { action, ...x }, t);
  const adm = (action, x) => as(A, action, x);
  const blob = async (name, b, t) => {
    const x = await fetch(B + "/functions/v1/" + name, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        apikey: AN,
        authorization: "Bearer " + (t || AN),
      },
      body: JSON.stringify(b),
    });
    return { s: x.status, h: x.headers, b: Buffer.from(await x.arrayBuffer()) };
  };
  await q("delete from request_limits");
  await drive("?fault=");
  const deck = F("deck.pptx"),
    old = F("deck.ppt");
  // ---- teams in every payment state
  const names = new Set();
  let extra = 0;
  const team = async (state, d = "aiml", ps = "UDB27-AIML-001") => {
    // A team name can be used only once.
    const name = "PPT " + state + (names.has(state) ? " " + ++extra : "");
    names.add(state);
    const b = reg({ d, ps, name });
    const s = await fn("submit-registration", b);
    const id = s.j.teamId;
    LEADER[id] = b.members[0].email;
    const [t] = await q(
      "select t.id, p.id pay from teams t join payments p on p.team_id=t.id and p.round=1 where t.team_id=$1",
      [id],
    );
    if (state === "approved")
      await fn(
        "admin-payment",
        {
          action: "approve",
          paymentId: t.pay,
          receiptConfirmed: true,
          receivedAmount: 200,
          receivedOn: today,
        },
        A,
      );
    if (state === "rejected" || state === "correction")
      await fn(
        "admin-payment",
        {
          action: state === "rejected" ? "reject" : "request_correction",
          paymentId: t.pay,
          reason: "SECRETREMARK",
          reasonCode: "Payment not received",
        },
        A,
      );
    return { id, uuid: t.id, pay: t.pay, b };
  };
  const T = {};
  for (const s of ["approved", "pending", "rejected", "correction"])
    T[s] = await team(s);
  const UNKNOWN = "UDB27-T-99999999";

  // ================= Know Your Status
  const TEXT = {
    approved: [
      "approved",
      "Your Round 1 payment has been verified successfully.",
    ],
    pending: [
      "pending",
      "Your payment is currently under verification. Please wait for confirmation.",
    ],
    rejected: [
      "rejected",
      "Your payment was not approved. Please contact the organisers.",
    ],
    correction: [
      "correction_required",
      "Your payment needs a correction. Read the reason below, then correct and resubmit your payment. You do not need to register again.",
    ],
  };
  for (const s of Object.keys(T)) {
    r = await status(T[s].id);
    ok(
      "status " + s,
      r.s === 200 &&
        r.j.paymentStatus === TEXT[s][0] &&
        r.j.message === TEXT[s][1] &&
        r.j.teamName === "PPT " + s,
      r,
    );
    ok(
      "status " + s + ": exactly the public fields",
      Object.keys(r.j).sort().join() ===
        (s === "correction" ? "correction," : "") +
          "message,ok,paymentStatus,teamName",
      r.j,
    );
  }
  r = await status(T.rejected.id);
  const leak = JSON.stringify(r.j);
  ok(
    "status leaks no UTR, contact, remark or reviewer",
    ![
      T.rejected.b.payment.transactionId,
      "SECRETREMARK",
      "@",
      "98765",
      "admin",
      T.rejected.uuid,
    ].some((x) => leak.includes(x)),
    leak,
  );
  r = await status("  " + T.approved.id.toLowerCase() + " ");
  ok(
    "status: small letters and spaces are fine",
    r.s === 200 && r.j.teamName === "PPT approved",
    r,
  );
  const NF = "Team ID not found. Please check your Team ID and try again.";
  for (const [n, x] of [
    ["unknown", UNKNOWN],
    ["wildcard", "UDB27-T-%"],
    ["SQL", "UDB27-T-1001' or '1'='1"],
    ["empty", ""],
    ["object", { neq: "" }],
    ["list", [T.approved.id]],
    ["PostgREST filter", "neq.UDB27-T-1"],
    ["very long", "UDB27-T-" + "1".repeat(5000)],
  ]) {
    r = await status(x);
    ok(
      "status " + n + " → not found",
      r.s === 404 && r.j.error === NF && !r.j.details,
      r,
    );
  }
  await q("update payments set verification_started_at=now() where id=$1", [
    T.pending.pay,
  ]);
  await fn(
    "admin-payment",
    {
      action: "approve",
      paymentId: T.pending.pay,
      receiptConfirmed: true,
      receivedAmount: 200,
      receivedOn: today,
    },
    A,
  );
  r = await status(T.pending.id);
  ok(
    "status follows the database at once",
    r.j.paymentStatus === "approved",
    r,
  );
  await fn(
    "admin-payment",
    {
      action: "reopen",
      paymentId: T.pending.pay,
      overrideReason: "bank check",
    },
    A,
  );
  r = await status(T.pending.id);
  ok(
    "status goes back when the approval is reopened",
    r.j.paymentStatus === "pending",
    r,
  );
  await q("alter table payments rename to payments_x");
  r = await status(T.approved.id);
  await q("alter table payments_x rename to payments");
  await q("notify pgrst,'reload schema'");
  await wait(400);
  ok(
    "status: a database failure is a plain error, not a status",
    r.s === 500 && r.j.error === "Unexpected server error.",
    r,
  );
  const many = await Promise.all(
    [...Array(40)].map((_, i) =>
      ask(
        "get-registration",
        { action: "payment_status", teamId: "UDB27-T-" + (70000 + i) },
        "203.0.113.50",
      ),
    ),
  );
  ok(
    "status: 30 checks per visitor, then 429",
    many.filter((x) => x.s === 404).length === 30 &&
      many.filter((x) => x.s === 429).length === 10 &&
      many.find((x) => x.s === 429).h === "600",
    many.map((x) => x.s),
  );
  r = await ask(
    "get-registration",
    { action: "payment_status", teamId: T.approved.id },
    "203.0.113.50",
  );
  ok("status: a real Team ID is refused too then", r.s === 429, r);
  r = await ask(
    "get-registration",
    { action: "payment_status", teamId: T.approved.id },
    "203.0.113.51",
  );
  ok("status: another visitor is not affected", r.s === 200, r);
  r = await Promise.all(
    [...Array(3)].map(() =>
      ask(
        "submit-ppt",
        { action: "check", teamId: T.approved.id },
        "203.0.113.50",
      ),
    ),
  );
  ok(
    "PPT Submission is hidden by default (404)",
    r.every((x) => x.s === 404),
    r,
  );
  await q("revoke execute on function take_request from service_role");
  r = await status(T.approved.id);
  await q("grant execute on function take_request to service_role");
  ok(
    "status: no lookups without a working limit",
    r.s === 503 && !r.j.teamName,
    r,
  );
  r = await fn("get-registration", {
    teamId: T.approved.id,
    email: T.approved.b.members[0].email,
  });
  ok(
    "the older status lookup still works",
    r.s === 200 && r.j.payment.paymentStatus === "approved",
    r,
  );

  // ================= settings
  const set = (x) => adm("ppt_submission_settings", x),
    show = (visible) =>
      adm("home_button_visibility", { button: "pptSubmission", visible });
  const btn = async () =>
    (await fn("public-content", { action: "home_buttons" })).j;
  r = await btn();
  const others = [r.samplePpt, r.taskBoard];
  ok("home button off by default", r.pptSubmission === false, r);
  r = await send(T.approved.id, deck);
  ok(
    "hidden: direct upload blocked",
    r.s === 404 && !(await files()).length,
    r,
  );
  r = await adm("ppt_submissions_list");
  ok(
    "everything off by default, no deadline invented",
    r.s === 200 &&
      !r.j.settings.visible &&
      !r.j.settings.open &&
      !r.j.settings.resubmission &&
      r.j.settings.deadline === null &&
      r.j.settings.drive.configured &&
      !r.j.settings.drive.connected,
    r.j?.settings,
  );
  r = await set({ open: true });
  ok("window cannot open before Drive is connected", r.s === 409, r);
  await drive("?fault=public");
  r = await adm("ppt_drive_connect");
  const f1 = (await q("select ppt_drive_folder_id f from homepage_feature"))[0]
    .f;
  r = await adm("ppt_drive_connect");
  ok(
    "a publicly shared folder is refused",
    !!f1 && r.s === 409 && /Restricted/.test(r.j.error),
    r,
  );
  await drive("?fault=");
  r = await adm("ppt_drive_connect");
  ok(
    "Drive connected, same folder kept",
    r.s === 200 && r.j.settings.drive.connected && (await drive()).length === 1,
    r,
  );
  await show(true);
  r = await btn();
  ok(
    "shown, the other two switches unchanged",
    r.pptSubmission === true &&
      [r.samplePpt, r.taskBoard].join() === others.join(),
    r,
  );
  r = await check(T.approved.id);
  ok(
    "visible but closed: eligible team cannot submit",
    r.s === 200 && r.j.eligible && !r.j.canSubmit && !r.j.open,
    r,
  );
  r = await send(T.approved.id, deck);
  ok(
    "closed: direct upload blocked",
    r.s === 403 && !(await files()).length,
    r,
  );
  for (const d of [
    "tomorrow",
    "2027-02-30T99:00:00+05:30",
    "2027-02-01T10:00",
    5,
  ]) {
    r = await set({ deadline: d });
    if (r.s !== 422) break;
  }
  ok("invalid deadlines refused", r.s === 422, r);
  r = await set({
    open: true,
    deadline: new Date(Date.now() - 60000).toISOString(),
  });
  ok(
    "a passed deadline closes the open window",
    r.s === 200 && r.j.settings.open && !r.j.settings.accepting,
    r,
  );
  r = [await check(T.approved.id), await send(T.approved.id, deck)];
  ok(
    "after the deadline: upload blocked",
    !r[0].j.canSubmit && /deadline/.test(r[0].j.closedReason) && r[1].s === 403,
    r,
  );
  r = await set({ deadline: "2030-01-31T23:59:00+05:30" });
  ok(
    "deadline in IST stored correctly",
    r.j.settings.accepting &&
      Date.parse(r.j.settings.deadline) === Date.UTC(2030, 0, 31, 18, 29),
    r,
  );

  // ================= eligibility
  const ETEXT = {
    approved: "Your payment is verified. You are eligible to submit your PPT.",
    pending:
      "Your payment is still under verification. PPT submission is unavailable until your payment is approved.",
    rejected: "Your payment was not approved. You cannot submit your PPT.",
    correction: "Please correct your payment before submitting your PPT.",
  };
  for (const s of Object.keys(T)) {
    r = await check(T[s].id);
    ok(
      "eligibility " + s,
      r.s === 200 &&
        r.j.message === ETEXT[s] &&
        r.j.eligible === (s === "approved") &&
        r.j.canSubmit === (s === "approved") &&
        r.j.domainId === "aiml" &&
        r.j.teamName === "PPT " + s &&
        !/@|98765/.test(JSON.stringify(r.j)),
      r,
    );
  }
  for (const s of ["pending", "rejected", "correction"]) {
    r = await send(T[s].id, deck);
    ok(s + ": direct upload blocked", r.s === 403 && r.j.error === ETEXT[s], r);
  }
  // the team leader's email
  const mate = T.approved.b.members[1].email;
  for (const [n, e] of [
    ["another team's leader", LEADER[T.pending.id]],
    ["a team mate", mate],
    ["no", null],
    ["an empty", ""],
    ["a wildcard", "%"],
  ]) {
    r = [
      await check(T.approved.id, e),
      await send(T.approved.id, deck, "a.pptx", { email: e }),
    ];
    ok(
      n + " email: check and upload refused, nothing revealed",
      r.every(
        (x) =>
          x.s === 404 &&
          x.j.error === NO_MATCH &&
          !/PPT approved/.test(JSON.stringify(x.j)),
      ) && !(await files()).length,
      r,
    );
  }
  r = await check(T.approved.id, { neq: "" });
  ok("an object as email is refused", r.s === 404, r);
  r = await check(T.approved.id, ` ${LEADER[T.approved.id].toUpperCase()} `);
  ok(
    "capital letters and spaces in the email are fine",
    r.s === 200 && r.j.canSubmit,
    r,
  );
  await q("delete from request_limits");
  const guess = (email, action = "check") =>
    ask("submit-ppt", { action, teamId: T.approved.id, email }, "203.0.113.70");
  r = await Promise.all(
    [...Array(50)].map((_, i) => guess(`g${i}@example.com`)),
  );
  r = [
    r.every((x) => x.s === 404),
    await guess("g@example.com"),
    await guess(LEADER[T.approved.id]),
    await send(T.approved.id, deck, "a.pptx", { ip: "203.0.113.70" }),
  ];
  ok(
    "50 wrong emails, then check and upload answer 429",
    r[0] && r.slice(1).every((x) => x.s === 429),
    r,
  );
  r = await Promise.all(
    [...Array(60)].map(() =>
      ask(
        "submit-ppt",
        {
          action: "check",
          teamId: T.approved.id,
          email: LEADER[T.approved.id],
        },
        "203.0.113.71",
      ),
    ),
  );
  ok(
    "correct checks are not limited: many teams share a campus network",
    r.every((x) => x.s === 200),
    r.map((x) => x.s),
  );
  await q("delete from request_limits");
  r = [await check(UNKNOWN), await send(UNKNOWN, deck)];
  ok(
    "unknown team blocked",
    r.every((x) => x.s === 404 && x.j.error === NO_MATCH),
    r,
  );
  {
    const f = new FormData();
    for (const [k, v] of [
      ["teamId", T.pending.id],
      ["email", LEADER[T.pending.id]],
      ["paymentStatus", "approved"],
      ["eligible", "true"],
      ["teamName", "X"],
      ["domainId", "web"],
    ])
      f.append(k, v);
    f.append("file", new Blob([deck]), "a.pptx");
    const x = await fetch(B + "/functions/v1/submit-ppt", {
      method: "POST",
      headers: { apikey: AN },
      body: f,
    });
    ok(
      "a payment status sent by the browser is ignored",
      x.status === 403,
      x.status,
    );
  }
  r = await Promise.all([
    fetch(B + "/rest/v1/rpc/submit_team_ppt", {
      method: "POST",
      headers: { apikey: AN, "content-type": "application/json" },
      body: JSON.stringify({
        p_team_code: T.approved.id,
        p_drive_file_id: "x",
        p_file_name: "x",
        p_file_size: 1,
      }),
    }),
    fetch(B + "/rest/v1/ppt_submissions", {
      method: "POST",
      headers: { apikey: AN, "content-type": "application/json" },
      body: JSON.stringify({ team_id: T.approved.uuid, drive_file_id: "x" }),
    }),
    fetch(B + "/rest/v1/ppt_submission_versions?select=*", {
      headers: { apikey: AN },
    }),
  ]);
  ok(
    "database cannot be used directly with the public key",
    r.every((x) => [401, 403, 404].includes(x.status)),
    r.map((x) => x.status),
  );
  const db = (id) =>
    pg
      .query("select submit_team_ppt($1,$2,'a.pptx',10)", [
        id,
        crypto.randomUUID(),
      ])
      .then(
        () => "saved",
        (e) => e.message,
      );
  ok(
    "the database itself refuses unapproved teams",
    (
      await Promise.all(
        ["pending", "rejected", "correction"].map((s) => db(T[s].id)),
      )
    ).every((x) => x === "PAYMENT_NOT_APPROVED") &&
      (await db(UNKNOWN)) === "TEAM_NOT_FOUND",
  );

  // ================= file checks
  const zip = Buffer.from("UEsFBgAAAAAAAAAAAAAAAAAAAAAAAA==", "base64");
  const cut = deck.subarray(0, deck.length - 400);
  const types =
    "application/vnd.openxmlformats-officedocument.presentationml.presentation";
  for (const [n, b, name] of [
    ["PDF renamed .pptx", Buffer.from(pdf, "base64"), "a.pptx"],
    ["PDF renamed .ppt", Buffer.from(pdf, "base64"), "a.ppt"],
    ["image renamed .pptx", Buffer.from(png, "base64"), "a.pptx"],
    ["HTML renamed .ppt", Buffer.from("<html><script>1</script>"), "a.ppt"],
    ["empty ZIP renamed .pptx", zip, "a.pptx"],
    ["Word file renamed .pptx", F("letter.docx"), "a.pptx"],
    ["Word 97 file renamed .ppt", F("letter.doc"), "a.ppt"],
    ["cut-off .pptx", cut, "a.pptx"],
    ["PDF as .pdf", Buffer.from(pdf, "base64"), "a.pdf"],
    ["real PPTX named .pdf", deck, "a.pdf"],
    ["real PPTX named .pptx.exe", deck, "a.pptx.exe"],
    ["PPTX content named .ppt", deck, "a.ppt"],
    [
      "only the PPT signature",
      Buffer.concat([old.subarray(0, 8), Buffer.alloc(2000)]),
      "a.ppt",
    ],
  ]) {
    r = await send(T.approved.id, b, name, { type: types });
    ok("refused: " + n, r.s === 422, r);
  }
  r = [
    await send(T.approved.id, null),
    await send(T.approved.id, Buffer.alloc(0)),
  ];
  ok(
    "refused: no file, empty file",
    r.every((x) => x.s === 422),
    r,
  );
  r = await send(T.approved.id, Buffer.alloc(25 * 1024 * 1024 + 1));
  ok("refused: over 25 MB", r.s === 413, r);
  ok(
    "nothing was stored by any refusal",
    !(await files()).length &&
      !(
        await q("select 1 from ppt_submissions where team_id=$1", [
          T.approved.uuid,
        ])
      ).length,
  );
  for (const x of ["full", "cut", "short", "public"]) {
    await drive("?fault=" + x);
    r = await send(T.approved.id, deck);
    if (r.s !== 502 || r.j.ok) break;
  }
  await drive("?fault=");
  ok(
    "Drive full, broken, incomplete or public: never reported as submitted",
    r.s === 502 &&
      /not submitted/.test(r.j.error) &&
      !(await files()).length &&
      !(
        await q("select 1 from ppt_submissions where team_id=$1", [
          T.approved.uuid,
        ])
      ).length,
    r,
  );
  ok(
    "the reason is recorded for admins without secrets",
    (
      await q("select message m from system_events where source='submit-ppt'")
    ).some((x) => /full/.test(x.m)) &&
      !(
        await q(
          "select 1 from system_events where message ~ 'test-refresh|test-secret|drive-token'",
        )
      ).length,
  );

  // ================= submission
  r = await Promise.all(
    [...Array(4)].map(() =>
      send(T.approved.id, deck, "C:\\fake\\My Deck.pptx"),
    ),
  );
  ok(
    "four clicks at once: one submission",
    r.filter((x) => x.s === 200).length === 1 &&
      r.filter((x) => x.s === 409).length === 3,
    r,
  );
  let fl = await files();
  ok(
    "exactly one file in the private Drive folder, byte for byte",
    fl.length === 1 &&
      fl[0].hash === sha(deck) &&
      fl[0].folder === f1 &&
      fl[0].name.startsWith(T.approved.id),
    fl,
  );
  let row = (
    await q("select * from ppt_submission_versions where team_ref=$1", [
      T.approved.uuid,
    ])
  )[0];
  ok(
    "metadata stored",
    row.team_id === T.approved.id &&
      row.team_name === "PPT approved" &&
      row.domain_id === "aiml" &&
      row.drive_file_id === fl[0].id &&
      row.file_name === "My Deck.pptx" &&
      Number(row.file_size) === deck.length &&
      row.status === "submitted" &&
      !!row.submitted_at,
    row,
  );
  r = await check(T.approved.id);
  ok(
    "team sees that it was received, no file name or Drive ID",
    !!r.j.submittedAt &&
      !r.j.canSubmit &&
      !/file-|pptx/.test(JSON.stringify(r.j)),
    r,
  );
  r = await send(T.approved.id, deck);
  ok(
    "second submission refused",
    r.s === 409 && /already/.test(r.j.error) && (await files()).length === 1,
    r,
  );
  const T2 = await team("approved", "web", "UDB27-WEB-001");
  r = await send(T2.id, old, "Old.ppt");
  ok(
    "genuine .ppt accepted",
    r.s === 200 &&
      !!r.j.submittedAt &&
      (await files()).some(
        (x) =>
          x.hash === sha(old) && x.type === "application/vnd.ms-powerpoint",
      ),
    r,
  );

  // payment taken back while the file is on its way
  {
    const T3 = await team("approved");
    await drive("?fault=slow");
    const p = send(T3.id, deck);
    await wait(700);
    await fn(
      "admin-payment",
      { action: "reopen", paymentId: T3.pay, overrideReason: "bank" },
      A,
    );
    r = await p;
    await drive("?fault=");
    ok(
      "payment reopened during the upload: refused and the file removed",
      r.s === 403 &&
        (await files()).length === 2 &&
        !(await q("select 1 from ppt_submissions where team_id=$1", [T3.uuid]))
          .length,
      [r, await files()],
    );
  }

  // ================= resubmission
  await set({ resubmission: true });
  r = await check(T.approved.id);
  ok("resubmission on: team may replace", r.j.canSubmit, r);
  r = await send(T.approved.id, old, "Better.ppt");
  let v = (await adm("ppt_submission_versions", { teamId: T.approved.uuid })).j
    .versions;
  ok(
    "replaced, the earlier version is kept",
    r.s === 200 &&
      v.length === 2 &&
      v[0].status === "submitted" &&
      v[0].file_name === "Better.ppt" &&
      v[1].status === "replaced" &&
      !!v[1].replaced_at &&
      (await files()).length === 3 &&
      (
        await q(
          "select count(*)::int c from ppt_submissions where team_id=$1",
          [T.approved.uuid],
        )
      )[0].c === 1,
    v,
  );
  r = await blob(
    "admin-api",
    { action: "ppt_version_file", versionId: v[1].id },
    A,
  );
  ok(
    "admin opens the earlier version",
    r.s === 200 && sha(r.b) === sha(deck),
    r.s,
  );
  r = await adm("evaluation_save", {
    teamId: T.approved.uuid,
    status: "in_review",
    notes: "",
  });
  r = [r, await check(T.approved.id), await send(T.approved.id, deck)];
  ok(
    "evaluation started: no more replacing",
    r[0].s === 200 && !r[1].j.canSubmit && r[2].s === 409,
    r,
  );
  await adm("evaluation_save", {
    teamId: T.approved.uuid,
    status: "not_started",
  });
  await set({ resubmission: false });
  r = await send(T.approved.id, deck);
  ok("resubmission off again", r.s === 409, r);

  // ================= admin and evaluation
  r = await adm("ppt_submissions_list");
  const me = r.j.rows.find((x) => x.teamId === T.approved.id),
    S = r.j.summary;
  ok(
    "list row complete",
    me.teamName === "PPT approved" &&
      me.domainId === "aiml" &&
      me.status === "resubmitted" &&
      me.submission.fileName === "Better.ppt" &&
      me.submission.source === "team" &&
      me.submission.earlierVersions === 1,
    me,
  );
  ok(
    "statuses of the others",
    ["pending", "rejected", "correction"].every(
      (s) =>
        r.j.rows.find((x) => x.teamId === T[s].id).status ===
        "payment_not_approved",
    ),
  );
  const [n] = await q(
    "select (select count(*) from payments where round=1 and payment_status='approved')::int e,(select count(*) from ppt_submissions)::int s,(select count(*) from ppt_submissions where evaluation_status<>'completed')::int p,(select count(*) from payments p join ppt_submissions s using(team_id) where round=1 and payment_status='approved')::int d,(select count(*) from teams)::int t",
  );
  ok(
    "totals equal the database",
    S.eligible === n.e &&
      S.submitted === n.s &&
      S.pending === n.p &&
      S.notSubmitted === n.e - n.d &&
      S.blocked === n.t - n.e &&
      S.completion === Math.round((n.d / n.e) * 1000) / 10 &&
      S.domains.reduce((a, d) => a + d.submitted, 0) === n.s &&
      S.domains.reduce((a, d) => a + d.eligible, 0) === n.e,
    [S, n],
  );
  r = await blob(
    "admin-api",
    { action: "submission_file", teamId: T.approved.uuid },
    A,
  );
  ok(
    "admin downloads the current file safely",
    r.s === 200 &&
      sha(r.b) === sha(old) &&
      r.h.get("content-type") === "application/octet-stream" &&
      r.h.get("content-disposition") === "attachment" &&
      r.h.get("cache-control") === "no-store",
    r.s,
  );
  r = await adm("submission_url", { teamId: T.approved.uuid });
  ok("no Drive link is handed out", r.s === 200 && r.j.url === null, r);
  r = await adm("evaluation_save", {
    teamId: T.approved.uuid,
    status: "completed",
    score: 88,
    recommended: true,
    notes: "ok",
  });
  r = [
    r,
    await adm("team_shortlist", { id: T.approved.uuid, shortlisted: true }),
  ];
  ok(
    "evaluation and shortlist work on a submitted PPT",
    r.every((x) => x.s === 200),
    r,
  );
  r = await adm("report", { type: "ppt_submissions" });
  ok(
    "existing PPT report includes it",
    r.j.rows.some((x) => x.includes(T.approved.id) && x.includes("Better.ppt")),
    r.s,
  );
  r = await adm("team_details", { teamId: T.approved.uuid });
  ok(
    "team timeline shows both submissions",
    ["ppt_submitted", "ppt_resubmitted"].every((a) =>
      r.j.timeline.some((x) => x.action === a),
    ),
    r.j?.timeline?.map((x) => x.action),
  );
  r = await adm("submission_save", {
    teamId: T2.uuid,
    fileName: "Org.pdf",
    fileBase64: pdf,
  });
  v = await q("select status from ppt_submission_versions where team_ref=$1", [
    T2.uuid,
  ]);
  r = [r, await adm("submission_url", { teamId: T2.uuid })];
  ok(
    "an organiser can still replace a PPT; the team's file is kept",
    r[0].s === 200 &&
      !!r[1].j.url &&
      v[0].status === "replaced" &&
      (await files()).length === 3,
    [r, v],
  );
  await set({ resubmission: true });
  r = await send(T2.id, deck, "Again.pptx");
  v = (await adm("ppt_submission_versions", { teamId: T2.uuid })).j.versions;
  ok(
    "the organiser's file is kept as a version too",
    r.s === 200 && v.length === 3 && v[1].file_name === "Org.pdf",
    v,
  );
  r = await blob(
    "admin-api",
    { action: "ppt_version_file", versionId: v[1].id },
    A,
  );
  ok(
    "and can be opened",
    r.s === 200 && r.b.toString().startsWith("%PDF"),
    r.s,
  );
  await set({ resubmission: false });

  // ================= roles
  const [vr] = await q(
    "select u.email e from payment_verifiers v join auth.users u on u.id=v.user_id where v.is_active and v.revoked_at is null and u.password is not null limit 1",
  );
  if (vr)
    await q("update auth.users set password='password1' where email=$1", [
      vr.e,
    ]);
  const V = vr && (await login(vr.e));
  const ACTIONS = [
    "ppt_submissions_list",
    "ppt_submission_settings",
    "ppt_drive_connect",
    "ppt_submission_versions",
    "ppt_version_file",
    "submission_file",
  ];
  for (const [who, t] of [
    ["visitor", undefined],
    ["Lab Lead / Tech Lead", L],
    ["Payment Verifier", V],
  ]) {
    r = await Promise.all([
      ...ACTIONS.map((a) =>
        as(t, a, {
          teamId: T.approved.uuid,
          versionId: v[1].id,
          open: false,
        }),
      ),
      as(t, "home_button_visibility", {
        button: "pptSubmission",
        visible: false,
      }),
    ]);
    ok(
      who + " cannot use submission management",
      (who === "visitor" || !!t) && r.every((x) => [401, 403].includes(x.s)),
      r.map((x) => x.s),
    );
  }
  const [{ d: domains }] = await q(
    "select assigned_domains d from lab_tech_leads where email='lead@test.local'",
  );
  await q(
    "update lab_tech_leads set assigned_domains='{aiml}' where email='lead@test.local'",
  );
  r = [
    await blob(
      "coordinator-api",
      { action: "submission_file", teamId: T.approved.uuid },
      L,
    ),
    await blob(
      "coordinator-api",
      { action: "submission_file", teamId: T2.uuid },
      L,
    ),
    await blob(
      "coordinator-api",
      { action: "submission_file", teamId: T.approved.uuid },
      V,
    ),
  ];
  ok(
    "a lead opens a PPT only in the assigned domain, as before",
    r[0].s === 200 && r[1].s === 404 && r[2].s === 403,
    r.map((x) => x.s),
  );
  await q(
    "update lab_tech_leads set assigned_domains=$1 where email='lead@test.local'",
    [domains],
  );
  ok(
    "admin settings and downloads are in the audit log",
    (
      await q(
        "select distinct action a from audit_log where actor_email='admin@test.local'",
      )
    ).filter((x) =>
      [
        "ppt_submission_visibility_changed",
        "ppt_submission_settings_changed",
        "ppt_drive_folder_created",
        "ppt_downloaded",
      ].includes(x.a),
    ).length === 4,
  );

  // ================= two independent visibilities
  const T5 = await team("approved");
  for (const [visible, open, code] of [
    [false, false, 404],
    [false, true, 404],
    [true, false, 403],
    [true, true, 200],
  ]) {
    await show(visible);
    await set({ open });
    r = [await status(T5.id), await btn(), await send(T5.id, deck)];
    ok(
      `PPT ${visible ? "shown" : "hidden"}, window ${open ? "open" : "closed"}: upload ${code}, Know Your Status works`,
      r[0].s === 200 &&
        r[0].j.paymentStatus === "approved" &&
        r[1].pptSubmission === visible &&
        [r[1].samplePpt, r[1].taskBoard].join() === others.join() &&
        r[2].s === code,
      r,
    );
  }
  const [kept] = await q(
    "select ppt_submission_visible v, ppt_submission_open o from homepage_feature",
  );
  await show(false);
  const [after] = await q(
    "select ppt_submission_visible v, ppt_submission_open o from homepage_feature",
  );
  ok(
    "hiding the button does not touch the window setting",
    kept.v && kept.o && !after.v && after.o,
    [kept, after],
  );
  await show(true);
  r = await adm("home_button_visibility", {
    button: "knowYourStatus",
    visible: false,
  });
  ok(
    "no admin switch exists for Know Your Status",
    r.s === 422 && (await status(T5.id)).s === 200,
    r,
  );
  await q("alter table homepage_feature rename to homepage_feature_x");
  await q("notify pgrst,'reload schema'");
  await wait(900);
  r = [await status(T5.id), await btn(), await send(T5.id, deck)];
  await q("alter table homepage_feature_x rename to homepage_feature");
  await q("notify pgrst,'reload schema'");
  await wait(900);
  ok(
    "settings unreadable: PPT closed, Know Your Status still works",
    r[0].s === 200 && r[1].pptSubmission === false && r[2].s !== 200,
    r,
  );

  // ================= switching off, and no Drive secrets
  const before = (
    await q("select count(*)::int c from ppt_submission_versions")
  )[0].c;
  await show(false);
  r = [
    await check(T.approved.id),
    await send(T2.id, deck),
    await fn("submit-ppt", { action: "window" }),
  ];
  ok(
    "hidden again: page, check and upload blocked, nothing deleted",
    r.every((x) => x.s === 404) &&
      (await q("select count(*)::int c from ppt_submission_versions"))[0].c ===
        before &&
      (await files()).length === 5,
    r,
  );
  await show(true);
  {
    const env = {
      ...process.env,
      DENO_SERVE_ADDRESS: "tcp:127.0.0.1:9191",
      NO_PROXY: "*",
      SUPABASE_URL: B,
      SUPABASE_ANON_KEY: AN,
      SUPABASE_SERVICE_ROLE_KEY: fs.readFileSync("svc", "utf8").trim(),
    };
    for (const k of Object.keys(env))
      if (/^(GOOGLE_|https?_proxy$)/i.test(k)) delete env[k];
    const d = spawn(
      process.env.DENO,
      [
        "run",
        "-A",
        "--node-modules-dir=none",
        "--no-check",
        process.env.ROOT + "/supabase/functions/submit-ppt/index.ts",
      ],
      { env, stdio: "ignore" },
    );
    const url = "http://127.0.0.1:9191/";
    for (
      let i = 0;
      i < 50 &&
      !(await fetch(url).then(
        () => 1,
        () => 0,
      ));
      i++
    )
      await wait(200);
    const T4 = await team("approved");
    r = await send(T4.id, deck, "a.pptx", { url });
    d.kill();
    ok(
      "without the Drive secrets nothing is accepted or faked",
      r.s === 403 &&
        !(await q("select 1 from ppt_submissions where team_id=$1", [T4.uuid]))
          .length,
      r,
    );
  }
  await q("delete from request_limits");
  r = [];
  for (let i = 0; i < 22; i++)
    r.push(
      (await send(UNKNOWN, Buffer.from("x"), "a.ppt", { ip: "203.0.113.60" }))
        .s,
    );
  ok(
    "20 uploads per visitor, then 429",
    r.filter((s) => s === 404).length === 20 &&
      r.slice(20).every((s) => s === 429),
    r,
  );
  await q("delete from request_limits");
  await set({ open: false, deadline: null });
  await show(false);
  // The faults above were on purpose; other suites read the error list.
  await q("delete from system_events where source='submit-ppt'");
  console.log(summary());
  await pg.end();
})().catch((e) => {
  console.log("STOP", e);
  process.exit(1);
});
