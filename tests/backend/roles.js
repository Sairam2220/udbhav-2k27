// Admin, Lab Lead / Tech Lead and Payment Verifier rights; manual emails. Run after operations.
const {
  pg,
  q,
  fs,
  AN,
  B,
  ok,
  fn,
  login,
  reg,
  today,
  summary,
} = require("./lib");
let k = (Date.now() + 5e7) % 1e8;
const mails = () =>
  fs.existsSync("mails.jsonl")
    ? fs
        .readFileSync("mails.jsonl", "utf8")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((x) => JSON.parse(x))
    : [];
const auth = async (p, b, t, m = "POST") => {
  const r = await fetch(B + "/auth/v1/" + p, {
    method: m,
    headers: {
      apikey: AN,
      "content-type": "application/json",
      ...(t ? { authorization: "Bearer " + t } : {}),
    },
    body: JSON.stringify(b),
  });
  return { s: r.status, j: await r.json().catch(() => null) };
};
(async () => {
  const A = await login("admin@test.local");
  const L = await login("lead@test.local");
  let r;
  const team = async (o) => {
    const b = reg(o);
    const r = await fn("submit-registration", b);
    const t = (
      await q("select id,team_id from teams where team_id=$1", [r.j.teamId])
    )[0];
    const p = (
      await q("select * from payments where team_id=$1 and round=1", [t.id])
    )[0];
    return { ...t, p, email: b.members[0].email, txn: b.payment.transactionId };
  };
  const pay = (id, action, x = {}, tok) =>
    fn("admin-payment", { action, paymentId: id, ...x }, tok);
  const yes = (a) => ({
    receiptConfirmed: true,
    receivedAmount: a,
    receivedOn: today,
  });
  const M = async () =>
    (await fn("admin-api", { action: "overview" }, A)).j.metrics;
  // ---- adding a verifier: admins only, nothing emailed
  const ve = "verifier" + k + "@test.local";
  const add = {
    action: "verifier_add",
    email: ve,
    fullName: "Vera Fier",
    password: "password1",
  };
  const accounts = async (e) =>
    (await q("select id from auth.users where email=$1", [e])).length;
  const emails = async () =>
    (await q("select count(*)::int n from email_logs"))[0].n + mails().length;
  const signsIn = async (email, password) =>
    (await auth("token?grant_type=password", { email, password })).s === 200;
  const mailsBefore = await emails();
  ok("lead cannot add", (await fn("admin-api", add, L)).s === 403);
  ok(
    "anonymous cannot add",
    [401, 403].includes((await fn("admin-api", add)).s),
  );
  r = await fn("admin-api", { ...add, email: "nope" }, A);
  ok("bad email refused", r.s === 422, r);
  r = await fn("admin-api", { ...add, password: "" }, A);
  ok(
    "a new email needs a password",
    r.s === 422 &&
      /no sign-in account/.test(r.j.error) &&
      !(await accounts(ve)),
    r,
  );
  r = await fn("admin-api", { ...add, email: " " + ve.toUpperCase() }, A);
  ok("admin adds a verifier", r.s === 200 && r.j.newAccount === true, r);
  ok("response holds no password", !/password1/.test(JSON.stringify(r.j)), r);
  ok("same person twice refused", (await fn("admin-api", add, A)).s === 409);
  ok("one account", (await accounts(ve)) === 1);
  ok(
    "password is not in the audit log",
    (
      await q(
        "select 1 from audit_log where to_jsonb(audit_log)::text like '%password1%'",
      )
    ).length === 0,
  );
  r = await fn("admin-api", { action: "verifier_invite", email: ve }, A);
  ok("the old invitation action is gone", r.s === 400, r);
  ok("adding sends no email", (await emails()) === mailsBefore);
  const V = await login(ve);
  ok("verifier signs in with that password", !!V);
  r = await fn("admin-payment", { action: "me" }, V);
  ok(
    "verifier role recognised",
    r.j.role === "payment_verifier" && r.j.fullName === "Vera Fier",
    r,
  );
  // ---- restrictions
  for (const a of [
    "overview",
    "export",
    "analytics",
    "report",
    "audit_list",
    "operations",
    "team_details",
    "team_shortlist",
    "coordinators_list",
    "coordinator_create",
    "verifiers_list",
    "verifier_add",
    "verifier_update",
    "verifier_remove",
    "verifier_reset",
    "verifier_activity",
    "feature_set",
  ])
    ok(
      "verifier refused: admin-api " + a,
      (await fn("admin-api", { action: a, email: "x@y.co", fullName: "Xx" }, V))
        .s === 403,
    );
  for (const f of ["email-admin", "certificate-api"])
    ok(
      "verifier refused: " + f,
      (await fn(f, { action: "list" }, V)).s === 403,
    );
  ok(
    "verifier refused: coordinator-api",
    (await fn("coordinator-api", { action: "operations" }, V)).s === 403,
  );
  for (const a of ["me", "queue", "activity", "email_history"])
    ok(
      "lead refused: admin-payment " + a,
      (await fn("admin-payment", { action: a }, L)).s === 403,
    );
  const rest = async (t, tok, o = {}) => {
    const x = await fetch(B + "/rest/v1/" + t, {
      ...o,
      headers: {
        authorization: "Bearer " + tok,
        apikey: AN,
        "content-type": "application/json",
        prefer: "return=representation",
      },
    });
    return { s: x.status, j: await x.json().catch(() => null) };
  };
  for (const t of [
    "payments",
    "teams",
    "team_members",
    "email_logs",
    "audit_log",
    "system_events",
    "admin_users",
    "lab_tech_leads",
    "ppt_submissions",
  ]) {
    r = await rest(t + "?select=*", V);
    ok(
      "RLS: verifier cannot read " + t,
      !Array.isArray(r.j) || r.j.length === 0,
      r,
    );
  }
  r = await rest("payment_verifiers?select=email", V);
  ok(
    "RLS: verifier reads only the own account",
    r.j.length === 1 && r.j[0].email === ve,
    r,
  );
  r = await rest("payment_verifiers?select=email", L);
  ok("RLS: lead reads no verifier", r.j.length === 0, r);
  r = await rest("payment_verifiers?email=eq." + ve, V, {
    method: "PATCH",
    body: '{"is_active":true}',
  });
  ok("RLS: verifier cannot edit accounts", r.s >= 400, r);
  r = await rest("coordinators?select=email", L);
  ok(
    "old website still finds the lead (view)",
    r.j.length === 1 && r.j[0].email === "lead@test.local",
    r,
  );
  r = await rest("coordinators?select=email", V);
  ok("view respects RLS", r.j.length === 0, r);
  for (const [n, t] of [
    ["admin", A],
    ["verifier", V],
    ["lead", L],
  ])
    for (const f of [
      "reopen_payment",
      "override_payment",
      "decide_payment",
      "payment_reviewer_role",
    ]) {
      r = await rest("rpc/" + f, t, {
        method: "POST",
        body: JSON.stringify(
          f === "payment_reviewer_role"
            ? { p_user: "00000000-0000-0000-0000-000000000000" }
            : {
                p_payment: "00000000-0000-0000-0000-000000000000",
                p_actor: "00000000-0000-0000-0000-000000000000",
                p_actor_email: "x",
                ...(f === "reopen_payment"
                  ? { p_reason: "x" }
                  : { p_decision: "approved" }),
                ...(f === "override_payment" ? { p_override_reason: "x" } : {}),
              },
        ),
      });
      ok(`RLS: ${n} browser cannot call ${f}`, r.s >= 400, r);
    }
  // ---- registration sends nothing
  const n0 = mails().length,
    l0 = (await q("select count(*)::int n from email_logs"))[0].n;
  const t1 = await team({ size: 5 });
  ok(
    "registration + screenshot: no email",
    mails().length === n0 &&
      (await q("select count(*)::int n from email_logs"))[0].n === l0,
  );
  // ---- queue and review
  const row = async (id) =>
    (await fn("admin-payment", { action: "queue" }, V)).j.payments.find(
      (p) => p.id === id,
    );
  let w = await row(t1.p.id);
  ok(
    "queue row is complete",
    w.team_code === t1.team_id &&
      w.leader_email === t1.email &&
      w.member_count === 5 &&
      w.expected_amount === 250 &&
      +w.amount === 250 &&
      w.transaction_id === t1.txn &&
      w.has_screenshot &&
      w.submitted_at &&
      w.email.status === "not_due" &&
      !("screenshot_path" in w),
    w,
  );
  r = await pay(t1.p.id, "details", {}, V);
  ok(
    "verifier opens details with members and leader",
    r.j.members.length === 5 &&
      r.j.team.leader.email === t1.email &&
      r.j.payment.verification_started_email === ve,
    r.j.payment,
  );
  w = await row(t1.p.id);
  ok("queue shows who opened it", w.verification_started_email === ve, w);
  ok(
    "verifier opens the screenshot",
    !!(await pay(t1.p.id, "screenshot_url", {}, V)).j.url,
  );
  ok(
    "no email before a decision",
    (await pay(t1.p.id, "email_preview", {}, V)).s === 409 &&
      (
        await pay(
          t1.p.id,
          "send_email",
          { emailType: "payment_approved", recipient: t1.email },
          V,
        )
      ).s === 409,
  );
  ok(
    "verifier must confirm the receipt",
    (
      await pay(
        t1.p.id,
        "approve",
        { receivedAmount: 250, receivedOn: today },
        V,
      )
    ).s === 422 && (await pay(t1.p.id, "approve", yes(200), V)).s === 422,
  );
  const m0 = await M();
  // The mail server is down: the email that goes with the decision fails, and
  // the reviewer sends it by hand below.
  fs.writeFileSync("refuse", "1");
  r = await pay(t1.p.id, "approve", yes(250), V);
  fs.rmSync("refuse");
  const r0 = r;
  ok(
    "verifier verifies; team confirmed",
    r.j.paymentStatus === "approved" && r.j.registrationStatus === "confirmed",
    r,
  );
  const m1 = await M();
  ok(
    "counts and revenue follow the verifier",
    m1.registration.confirmed === m0.registration.confirmed + 1 &&
      m1.payments.verifiedRevenue === m0.payments.verifiedRevenue + 250,
    [m0, m1],
  );
  let d = (await q("select * from payments where id=$1", [t1.p.id]))[0];
  ok(
    "decision stores who, role and when",
    d.reviewed_by_email === ve &&
      d.reviewed_by_role === "payment_verifier" &&
      d.reviewed_at,
    d,
  );
  let au = (
    await q(
      "select * from audit_log where entity_id=$1 and action='payment_approved'",
      [t1.p.id],
    )
  )[0];
  ok(
    "audit names the verifier role",
    au.actor_role === "payment_verifier" && au.actor_email === ve,
    au,
  );
  ok(
    "the decision stays when its email fails",
    mails().length === n0 && /not sent/.test(r0.j.email.error),
    r0,
  );
  w = await row(t1.p.id);
  ok(
    "queue: email failed",
    w.email.status === "failed" && w.email.type === "payment_approved",
    w.email,
  );
  // ---- manual email
  r = await pay(t1.p.id, "email_preview", {}, V);
  const pv = r.j.email;
  ok(
    "preview: recipient, ID, name, amount, status",
    pv.recipient === t1.email &&
      pv.type === "payment_approved" &&
      [
        t1.team_id,
        "Payment Status",
        "₹250",
        "Verified",
        "srkreccsibody@gmail.com",
      ].every((x) => pv.html.includes(x)),
    pv,
  );
  ok("preview sends nothing", mails().length === n0);
  const send = (id, x, t = V) => pay(id, "send_email", x, t);
  const ex = { emailType: pv.type, recipient: pv.recipient };
  ok(
    "wrong type or recipient refused",
    (await send(t1.p.id, { ...ex, emailType: "payment_rejected" })).s === 409 &&
      (await send(t1.p.id, { ...ex, recipient: "other@x.co" })).s === 409,
  );
  ok("lead cannot send", (await send(t1.p.id, ex, L)).s === 403);
  const five = await Promise.all(
    Array.from({ length: 5 }, () => send(t1.p.id, ex)),
  );
  ok(
    "5 clicks at once = one email",
    five.filter((x) => x.s === 200).length === 1 &&
      five.filter((x) => x.s === 409).length === 4 &&
      mails().length === n0 + 1,
    five.map((x) => [x.s, x.j]),
  );
  r = await send(t1.p.id, ex);
  ok(
    "second send refused without Resend",
    r.s === 409 && mails().length === n0 + 1,
    r,
  );
  const re = await Promise.all(
    [1, 2, 3].map(() => send(t1.p.id, { ...ex, resend: true })),
  );
  ok(
    "explicit resend sends once more",
    re.filter((x) => x.s === 200).length === 1 && mails().length === n0 + 2,
    re.map((x) => x.j),
  );
  w = await row(t1.p.id);
  ok(
    "queue: sent, by whom, when, twice",
    w.email.status === "sent" &&
      w.email.sentBy === ve &&
      w.email.sentAt &&
      w.email.count === 2,
    w.email,
  );
  let el = await q(
    "select * from email_logs where payment_id=$1 order by created_at",
    [t1.p.id],
  );
  ok(
    "log: sender, role, recipient, type, answer, resend",
    el.length === 2 &&
      el[0].sent_by_email === ve &&
      el[0].sent_by_role === "payment_verifier" &&
      el[0].recipient_email === t1.email &&
      /^250/.test(el[0].provider_response) &&
      !el[0].is_resend &&
      el[1].is_resend,
    el,
  );
  let ac = (
    await q(
      "select action from audit_log where entity_id=$1 and action like 'email%' order by created_at",
      [t1.p.id],
    )
  ).map((x) => x.action);
  ok(
    "send and resend are audited",
    ac.join() === "email_failed,email_sent,email_resent",
    ac,
  );
  // ---- decisions of verifier are final for them; admin can change
  for (const [a, s] of [
    ["reject", 403],
    ["request_correction", 409],
  ])
    ok(
      "verifier cannot change a decision: " + a,
      (await pay(t1.p.id, a, { reason: "x", reasonCode: "Other" }, V)).s === s,
    );
  r = await pay(t1.p.id, "reopen", { overrideReason: "x" }, V);
  ok("verifier cannot reopen", r.s === 403, r);
  r = await pay(
    t1.p.id,
    "reject",
    { reason: "x", reasonCode: "Other", overrideReason: "x" },
    V,
  );
  ok("verifier cannot override", r.s === 403, r);
  r = await pay(t1.p.id, "reopen", {}, A);
  ok("reopen needs a reason", r.s === 422, r);
  r = await pay(
    t1.p.id,
    "approve",
    { ...yes(250), overrideReason: "again" },
    A,
  );
  ok("override to the same decision refused", r.s === 409, r);
  r = await pay(
    t1.p.id,
    "reject",
    {
      reason: "Bank reversed it",
      reasonCode: "Payment not received",
      overrideReason: "Bank statement shows a reversal",
    },
    A,
  );
  ok(
    "admin overrides",
    r.j.paymentStatus === "rejected" && r.j.registrationStatus === "rejected",
    r,
  );
  const m2 = await M();
  ok(
    "override removes revenue and confirmation",
    m2.registration.confirmed === m0.registration.confirmed &&
      m2.payments.verifiedRevenue === m0.payments.verifiedRevenue,
    [m0, m2],
  );
  au = await q(
    "select action,actor_email,details from audit_log where entity_id=$1 and action in ('payment_reopened','payment_rejected') order by created_at",
    [t1.p.id],
  );
  ok(
    "override keeps reason and first reviewer",
    au[0].details.reason === "Bank statement shows a reversal" &&
      au[0].details.previous_reviewer === ve &&
      au[1].actor_email === "admin@test.local",
    au,
  );
  w = await row(t1.p.id);
  ok(
    "new decision needs its own email",
    w.email.status === "not_sent" &&
      w.email.type === "payment_rejected" &&
      mails().length === n0 + 2,
    w.email,
  );
  r = await pay(t1.p.id, "email_preview", {}, A);
  ok(
    "rejection preview: reason, final, no way to send again",
    r.j.email.html.includes("Bank reversed it") &&
      /final/.test(r.j.email.html) &&
      !/correct-payment|round-2/.test(r.j.email.html) &&
      r.j.email.html.includes(t1.team_id),
    r.j.email?.subject,
  );
  ok(
    "admin can send too",
    (
      await send(
        t1.p.id,
        { emailType: "payment_rejected", recipient: t1.email },
        A,
      )
    ).s === 200,
  );
  r = await pay(t1.p.id, "reopen", { overrideReason: "Check again" }, A);
  d = (
    await q(
      "select p.*,t.registration_status rs from payments p join teams t on t.id=p.team_id where p.id=$1",
      [t1.p.id],
    )
  )[0];
  ok(
    "admin reopens",
    d.payment_status === "under_review" &&
      d.rs === "pending_payment" &&
      !d.reviewed_by,
    d,
  );
  r = await pay(t1.p.id, "reopen", { overrideReason: "x" }, A);
  ok("nothing to reopen twice", r.s === 409, r);
  fs.writeFileSync("refuse", "1");
  r = await pay(
    t1.p.id,
    "request_correction",
    { reason: "Upload the full screenshot", reasonCode: "Screenshot unclear" },
    V,
  );
  fs.rmSync("refuse");
  r = await pay(t1.p.id, "details", {}, V);
  ok(
    "correction stage",
    r.j.team.stage === "CORRECTION_REQUIRED" &&
      r.j.payment.payment_status === "correction_requested",
    r.j.team,
  );
  r = await pay(t1.p.id, "email_preview", {}, V);
  ok(
    "correction preview",
    r.j.email.type === "payment_correction_requested" &&
      r.j.email.html.includes("Upload the full screenshot"),
    r.j.email?.subject,
  );
  // ---- failure and retry: the mail server refuses this recipient
  await q(
    "update team_members set email='bounce'||email where team_id=$1 and member_number=1",
    [t1.id],
  );
  const bad = "bounce" + t1.email;
  let nb = mails().length;
  r = await send(t1.p.id, {
    emailType: "payment_correction_requested",
    recipient: t1.email,
  });
  ok(
    "recipient changed since the preview → refused",
    r.s === 409 && mails().length === nb,
    r,
  );
  fs.writeFileSync("refuse", "1");
  r = await send(t1.p.id, {
    emailType: "payment_correction_requested",
    recipient: bad,
  });
  ok("failure is reported", r.s === 502 && /not sent/.test(r.j.error), r);
  w = await row(t1.p.id);
  ok(
    "status Failed with the error, not Sent",
    w.email.status === "failed" && !!w.email.error && !w.email.sentAt,
    w.email,
  );
  const m3 = await M();
  ok("failed emails counted", m3.emails.failed >= 1, m3.emails);
  fs.rmSync("refuse");
  r = await send(t1.p.id, {
    emailType: "payment_correction_requested",
    recipient: bad,
  });
  w = await row(t1.p.id);
  ok(
    "retry works",
    r.s === 200 && w.email.status === "sent" && mails().length === nb + 1,
    [r, w.email],
  );
  ok(
    "every failure is audited",
    (
      await q(
        "select action from audit_log where entity_id=$1 and action='email_failed'",
        [t1.p.id],
      )
    ).length === 3,
  );
  // ---- history pages
  r = await fn(
    "admin-payment",
    { action: "email_history", search: t1.team_id },
    V,
  );
  ok(
    "email history",
    r.j.total === 4 &&
      r.j.emails.every(
        (e) =>
          e.team_code === t1.team_id && e.email_type.startsWith("payment_"),
      ),
    r.j,
  );
  r = await fn("admin-payment", { action: "activity" }, V);
  ok(
    "own activity only",
    r.j.entries.length > 5 &&
      r.j.entries.every((e) => e.actor_email === ve) &&
      r.j.entries.some((e) => e.action === "signed_in"),
    r.j.entries?.length,
  );
  // ---- admin view of verifiers
  r = await fn("admin-api", { action: "verifiers_list" }, A);
  let v = r.j.verifiers.find((x) => x.email === ve);
  const vid = v.id;
  ok(
    "verifier list with statistics",
    v.stats.verified === 1 &&
      v.stats.corrections === 1 &&
      v.stats.emailsSent === 3 &&
      v.accepted_at &&
      v.last_login_at &&
      v.stats.lastActivity,
    v,
  );
  r = await fn("admin-api", { action: "verifier_activity", id: vid }, A);
  ok(
    "admin sees verifier activity",
    r.j.entries.some((e) => e.action === "payment_approved"),
    r,
  );
  r = (
    await fn("admin-api", { action: "analytics", filters: { verifier: ve } }, A)
  ).j.analytics;
  ok(
    "analytics: verifier filter",
    r.reviewerActivity.length >= 1 &&
      r.reviewerActivity[0].email === ve &&
      r.totals.submitted === 1 &&
      r.emailTrend.reduce((a, x) => a + x.sent, 0) === 3,
    [r.reviewerActivity, r.totals],
  );
  r = (await fn("admin-api", { action: "analytics" }, A)).j.analytics;
  ok(
    "analytics: workload of everyone",
    r.reviewerActivity.some((x) => x.email === ve && x.approved === 1) &&
      r.reviewerActivity.some((x) => x.email === "admin@test.local"),
    r.reviewerActivity,
  );
  for (const t of ["verifier_activity", "emails_sent", "email_failures"]) {
    r = await fn("admin-api", { action: "report", type: t }, A);
    ok(
      "report " + t + " has rows",
      r.s === 200 && (t === "email_failures" || r.j.rows.length > 0),
      r.j,
    );
  }
  const la = (await fn("coordinator-api", { action: "analytics" }, L)).j;
  ok(
    "leads get no verifier or email analytics",
    !/reviewer|emailTrend|revenue/.test(JSON.stringify(la)),
    la,
  );
  // ---- pause, reset, remove, return
  r = await fn(
    "admin-api",
    { action: "verifier_update", id: vid, isActive: false },
    A,
  );
  ok(
    "paused verifier blocked at once, same session",
    (await fn("admin-payment", { action: "queue" }, V)).s === 403,
    r,
  );
  {
    let e;
    const o = await team();
    const uid = (
      await q("select user_id u from payment_verifiers where id=$1", [vid])
    )[0].u;
    try {
      await q(
        "select * from decide_payment($1,'approved',$2,'v',null,null,200,current_date)",
        [o.p.id, uid],
      );
    } catch (x) {
      e = x;
    }
    ok(
      "DB: paused verifier cannot decide",
      /REVIEWER_REQUIRED/.test(e?.message),
      e?.message,
    );
    e = null;
    const lid = (
      await q(
        "select user_id u from lab_tech_leads where email='lead@test.local'",
      )
    )[0].u;
    try {
      await q(
        "select * from decide_payment($1,'approved',$2,'l',null,null,200,current_date)",
        [o.p.id, lid],
      );
    } catch (x) {
      e = x;
    }
    ok(
      "DB: lead cannot decide",
      /REVIEWER_REQUIRED/.test(e?.message),
      e?.message,
    );
  }
  await fn(
    "admin-api",
    { action: "verifier_update", id: vid, isActive: true },
    A,
  );
  ok(
    "activated again",
    (await fn("admin-payment", { action: "queue" }, V)).s === 200,
  );
  r = await fn(
    "admin-api",
    { action: "verifier_reset", id: vid, password: "short" },
    A,
  );
  ok("short password refused", r.s === 422, r);
  r = await fn(
    "admin-api",
    { action: "verifier_reset", id: vid, password: "password2" },
    A,
  );
  ok(
    "admin sets a new password",
    r.s === 200 &&
      (await signsIn(ve, "password2")) &&
      !(await signsIn(ve, "password1")),
    r,
  );
  const remove = (id, tok = A) =>
    fn("admin-api", { action: "verifier_remove", id }, tok);
  ok(
    "a verifier or lead cannot remove",
    (await remove(vid, V)).s === 403 && (await remove(vid, L)).s === 403,
  );
  r = await remove(vid);
  ok(
    "removed: no payment access, account stays",
    r.s === 200 &&
      (await fn("admin-payment", { action: "me" }, V)).s === 403 &&
      (await signsIn(ve, "password2")) &&
      (await accounts(ve)) === 1,
    r,
  );
  ok(
    "removed cannot simply be activated or given a password",
    (
      await fn(
        "admin-api",
        { action: "verifier_update", id: vid, isActive: true },
        A,
      )
    ).s === 409 &&
      (
        await fn(
          "admin-api",
          { action: "verifier_reset", id: vid, password: "password3" },
          A,
        )
      ).s === 409,
  );
  ok(
    "history stays after removing",
    (await q("select 1 from audit_log where actor_email=$1", [ve])).length > 5,
  );
  // Accounts removed by the earlier version were blocked from signing in.
  await q("update auth.users set banned=true where email=$1", [ve]);
  r = await fn("admin-api", { ...add, password: "" }, A);
  const again = await q("select id from payment_verifiers where email=$1", [
    ve,
  ]);
  ok(
    "added again: same row, account and password",
    r.s === 200 &&
      r.j.newAccount === false &&
      again.length === 1 &&
      again[0].id === vid &&
      (await signsIn(ve, "password2")) &&
      (await fn("admin-payment", { action: "me" }, V)).s === 200,
    [r, again],
  );

  // ---- one account, several roles
  const roleRow = async (table, e) =>
    (await q(`select * from ${table} where email=$1`, [e]))[0];
  const leadBefore = await roleRow("lab_tech_leads", "lead@test.local");
  const adminBefore = await roleRow("admin_users", "admin@test.local");
  r = await fn(
    "admin-api",
    { ...add, email: "lead@test.local", password: "different1" },
    A,
  );
  const leadVerifier = await roleRow("payment_verifiers", "lead@test.local");
  ok(
    "a lead can also be a verifier",
    r.s === 200 &&
      r.j.newAccount === false &&
      leadVerifier.user_id === leadBefore.user_id &&
      (await accounts("lead@test.local")) === 1,
    r,
  );
  ok(
    "the password in use is not changed",
    (await signsIn("lead@test.local", "password1")) &&
      !(await signsIn("lead@test.local", "different1")),
  );
  ok(
    "that session has both roles, not admin",
    (await fn("coordinator-api", { action: "me" }, L)).s === 200 &&
      (await fn("admin-payment", { action: "me" }, L)).j.role ===
        "payment_verifier" &&
      (await fn("admin-api", { action: "overview" }, L)).s === 403,
  );
  r = await fn(
    "admin-api",
    { ...add, email: "admin@test.local", password: "" },
    A,
  );
  const adminVerifier = await roleRow("payment_verifiers", "admin@test.local");
  ok(
    "an admin can also be a verifier",
    r.s === 200 && adminVerifier.user_id === adminBefore.user_id,
    r,
  );
  r = await fn("admin-payment", { action: "me" }, A);
  ok(
    "and keeps admin rights",
    r.j.role === "admin" &&
      !!(await roleRow("payment_verifiers", "admin@test.local")).accepted_at,
    r,
  );
  const lead = (email, password = "") =>
    fn(
      "admin-api",
      { action: "coordinator_create", email, fullName: "Both Roles", password },
      A,
    );
  r = await lead(ve);
  ok(
    "a verifier can also be a lead",
    r.s === 200 &&
      r.j.newAccount === false &&
      (await accounts(ve)) === 1 &&
      (await fn("coordinator-api", { action: "me" }, V)).s === 200 &&
      (await fn("admin-payment", { action: "me" }, V)).s === 200,
    r,
  );
  ok("the same lead twice refused", (await lead(ve)).s === 409);
  r = await lead("admin@test.local");
  const adminLead = r.j.coordinator;
  ok(
    "all three roles on one account",
    r.s === 200 &&
      (await accounts("admin@test.local")) === 1 &&
      (await fn("admin-api", { action: "coordinators_list" }, A)).s === 200 &&
      (await fn("coordinator-api", { action: "me" }, A)).s === 200,
    r,
  );
  ok(
    "a new lead still needs a password",
    (await lead("new" + k + "@test.local")).s === 422,
  );
  // A second admin must not get a new password through another role.
  const a2 = "admin2" + k + "@test.local";
  await fn("admin-api", { ...add, email: a2 }, A);
  await lead(a2);
  const v2 = await roleRow("payment_verifiers", a2);
  await q("insert into admin_users(user_id,email) values($1,$2)", [
    v2.user_id,
    a2,
  ]);
  ok(
    "another admin's password cannot be changed through a role",
    (
      await fn(
        "admin-api",
        { action: "verifier_reset", id: v2.id, password: "taken-over" },
        A,
      )
    ).s === 409 &&
      (
        await fn(
          "admin-api",
          {
            action: "coordinator_reset",
            id: (await roleRow("lab_tech_leads", a2)).id,
            password: "taken-over",
          },
          A,
        )
      ).s === 409 &&
      (await signsIn(a2, "password1")),
  );
  // An invitation from the earlier version that was never used.
  const old = "old" + k + "@test.local";
  const { u: oldId } = (
    await q("insert into auth.users(email) values($1) returning id u", [old])
  )[0];
  ok(
    "an account without a password asks for one",
    (await fn("admin-api", { ...add, email: old, password: "" }, A)).s === 422,
  );
  r = await fn("admin-api", { ...add, email: old }, A);
  ok(
    "and is then used, not duplicated",
    r.s === 200 &&
      (await roleRow("payment_verifiers", old)).user_id === oldId &&
      (await signsIn(old, "password1")),
    r,
  );
  ok(
    "no email was sent for any of this",
    (
      await q(
        "select 1 from email_logs where email_type like 'verifier%' or (recipient_email = any($1) and email_type <> 'resubmission_notice')",
        [[ve, a2, old, "lead@test.local", "admin@test.local"]],
      )
    ).length === 0 &&
      !mails().some((m) => [ve, a2, old].some((e) => m.to.includes(e))),
  );

  // Removing the role leaves everything else as it was.
  await remove(leadVerifier.id);
  await remove(adminVerifier.id);
  await remove(v2.id);
  const after = await roleRow("lab_tech_leads", "lead@test.local");
  ok(
    "removing the verifier role keeps the other roles",
    JSON.stringify(after.user_id) === JSON.stringify(leadBefore.user_id) &&
      after.is_active &&
      JSON.stringify(after.assigned_domains) ===
        JSON.stringify(leadBefore.assigned_domains) &&
      (await fn("coordinator-api", { action: "me" }, L)).s === 200 &&
      (await fn("admin-payment", { action: "me" }, L)).s === 403 &&
      (await fn("admin-api", { action: "overview" }, A)).s === 200,
    after,
  );
  // The later suites expect only the original roles.
  await q("delete from lab_tech_leads where id=$1 or email = any($2)", [
    adminLead.id,
    [ve, a2],
  ]);
  await q("delete from admin_users where email=$1", [a2]);
  await q("update auth.users set password='password1' where email=$1", [ve]);
  ok(
    "account changes audited",
    (
      await q(
        "select distinct action from audit_log where entity='payment_verifiers' and entity_id=$1",
        [vid],
      )
    ).length >= 5,
    await q("select action from audit_log where entity='payment_verifiers'"),
  );
  console.log(summary());
  await pg.end();
})().catch((e) => {
  console.error("CRASH", e);
  process.exit(1);
});
