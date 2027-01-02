// Payments, evaluation, dashboards, reports and operations. Run after core.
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
let k = (Date.now() + 5e7) % 1e8;

(async () => {
  const A = await login("admin@test.local");
  await q(
    "insert into auth.users(email,password) values('lead@test.local','password1') on conflict do nothing",
  );
  const L0 = (
    await q("select id from auth.users where email='lead@test.local'")
  )[0].id;
  await q(
    "insert into lab_tech_leads(user_id,email,full_name,assigned_domains) values($1,'lead@test.local','Lead One','{cyber}') on conflict (user_id) do update set is_active=true,assigned_domains='{cyber}'",
    [L0],
  );
  const L = await login("lead@test.local");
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
  const pay = (id, action, x = {}, tok = A) =>
    fn("admin-payment", { action, paymentId: id, ...x }, tok);
  const yes = (a) => ({
    receiptConfirmed: true,
    receivedAmount: a,
    receivedOn: today,
  });
  const M = async () =>
    (await fn("admin-api", { action: "overview" }, A)).j.metrics;
  let r;
  // ---- metrics move only on verification
  const m0 = await M();
  const c1 = await team({ d: "cyber", ps: "UDB27-CYBER-001", size: 5 });
  let m = await M();
  ok(
    "submitted team with screenshot is NOT confirmed or revenue",
    m.registration.confirmed === m0.registration.confirmed &&
      m.payments.verifiedRevenue === m0.payments.verifiedRevenue &&
      m.payments.pendingVerification === m0.payments.pendingVerification + 1 &&
      m.payments.unverifiedAmount === m0.payments.unverifiedAmount + 250 &&
      m.registration.confirmedParticipants ===
        m0.registration.confirmedParticipants,
    [m0, m],
  );
  r = await pay(c1.p.id, "details");
  ok(
    "details: expected 5×50, checks pass, leader contact",
    r.j.expectedAmount === 250 &&
      r.j.checks.every((c) => c.status === "pass") &&
      r.j.team.leader.email === c1.email &&
      r.j.team.member_count === 5 &&
      !JSON.stringify(r.j).includes("registrations/"),
    r,
  );
  ok(
    "opening a payment starts verification",
    r.j.team.stage === "UNDER_VERIFICATION" &&
      (await M()).registration.stages.UNDER_VERIFICATION ===
        m.registration.stages.UNDER_VERIFICATION + 1,
    r.j.team,
  );
  // ---- approval rules
  r = await pay(c1.p.id, "approve");
  ok("approve without receipt confirmation refused", r.s === 422, r);
  r = await pay(c1.p.id, "approve", {
    receivedAmount: 250,
    receivedOn: today,
    receiptConfirmed: "true",
  });
  ok("receiptConfirmed must be true", r.s === 422, r);
  r = await pay(c1.p.id, "approve", yes(200));
  ok("received amount below the fee refused", r.s === 422, r);
  r = await pay(c1.p.id, "approve", { ...yes(250), receivedOn: "2099-01-01" });
  ok("future receipt date refused", r.s === 422, r);
  for (const a of [
    "details",
    "screenshot_url",
    "approve",
    "reject",
    "request_correction",
    "add_note",
  ]) {
    r = await pay(
      c1.p.id,
      a,
      { ...yes(250), reason: "x", reasonCode: "Other", note: "n" },
      L,
    );
    ok("lead refused: payment " + a, r.s === 403, r);
    r = await pay(
      c1.p.id,
      a,
      { ...yes(250), reason: "x", reasonCode: "Other", note: "n" },
      null,
    );
    ok("anonymous refused: payment " + a, r.s === 401 || r.s === 403, r);
  }
  r = await pay(c1.p.id, "reject", { reason: "x" });
  ok("reject needs a category", r.s === 422, r);
  r = await pay(c1.p.id, "reject", { reasonCode: "Other" });
  ok("reject needs a reason", r.s === 422, r);
  r = await pay(c1.p.id, "add_note", { note: "Called the bank" });
  ok("note saved", r.s === 200, r);
  const five = await Promise.all(
    Array.from({ length: 5 }, () => pay(c1.p.id, "approve", yes(250))),
  );
  ok(
    "5 simultaneous approvals: exactly one succeeds",
    five.filter((x) => x.s === 200).length === 1 &&
      five.filter((x) => x.s === 409).length === 4,
    five,
  );
  const m1 = await M();
  ok(
    "approval: +1 confirmed, +5 participants, +₹250 once",
    m1.registration.confirmed === m.registration.confirmed + 1 &&
      m1.registration.confirmedParticipants ===
        m.registration.confirmedParticipants + 5 &&
      m1.payments.verifiedRevenue === m.payments.verifiedRevenue + 250 &&
      m1.payments.round1Revenue === m.payments.round1Revenue + 250,
    [m, m1],
  );
  r = await pay(c1.p.id, "details");
  const h = r.j.history.map((x) => x.action);
  ok(
    "history: submitted, started, note, approved with values",
    [
      "payment_submitted",
      "payment_verification_started",
      "payment_note_added",
      "payment_approved",
    ].every((a) => h.includes(a)) &&
      h.filter((a) => a === "payment_approved").length === 1 &&
      r.j.history.find((x) => x.action === "payment_approved").previous_value
        .status === "under_review" &&
      r.j.history.find((x) => x.action === "payment_approved").actor_email ===
        "admin@test.local",
    h,
  );
  for (const a of ["reject", "request_correction"])
    ok(
      "verified payment is final: " + a,
      (await pay(c1.p.id, a, { reason: "x", reasonCode: "Other" })).s === 409,
    );
  // ---- duplicates
  r = await fn(
    "submit-registration",
    reg({ txn: " " + c1.txn.slice(0, 4) + c1.txn.slice(4) + " " }),
  );
  ok("same transaction ID with spaces → 409", r.s === 409, r);
  const a1 = await team({ txn: "6" + String(k).padStart(11, "0") });
  r = await fn(
    "submit-registration",
    reg({ txn: a1.txn.slice(0, 4) + "-" + a1.txn.slice(4) }),
  );
  ok("same transaction ID with a dash → 409", r.s === 409, r);
  await q("update payments set transaction_id=$2 where id=$1", [
    a1.p.id,
    "OLD-STYLE-" + k,
  ]);
  r = await pay(a1.p.id, "details");
  await q("update payments set transaction_id=$2 where id=$1", [
    a1.p.id,
    a1.txn,
  ]);
  ok(
    "unusual transaction ID is flagged, not blocked",
    r.j.checks.find((c) => c.id === "format").status === "warning",
    r.j.checks,
  );
  // a duplicate that already exists in old data (unique index absent) is still blocked
  {
    const c = await pg.connect();
    try {
      await c.query("begin");
      await c.query("drop index payments_transaction_id_normalized_key");
      await c.query("drop index payments_transaction_id_plain_key");
      const o = (
        await c.query("select id,team_id from payments where team_id=$1", [
          a1.id,
        ])
      ).rows[0];
      const b = await c.query(
        "select id from payments where payment_status='under_review' and round=1 and id<>$1 limit 1",
        [o.id],
      );
      await c.query(
        "update payments set transaction_id=lower($2)||' ' where id=$1",
        [b.rows[0].id, a1.txn],
      );
      let e;
      try {
        const u = (await c.query("select user_id from admin_users limit 1"))
          .rows[0].user_id;
        await c.query(
          "select * from decide_payment($1,'approved',$2,'a',null,null,200,current_date)",
          [o.id, u],
        );
      } catch (x) {
        e = x;
      }
      ok(
        "old duplicate transaction ID cannot be approved",
        /DUPLICATE_TRANSACTION/.test(e?.message),
        e?.message,
      );
    } finally {
      await c.query("rollback");
      c.release();
    }
  }
  // ---- correction + resubmission, round 1
  r = await pay(a1.p.id, "request_correction", {
    reason: "Screenshot is cropped",
    reasonCode: "Screenshot unclear",
  });
  ok(
    "correction requested, registration still open",
    r.j.paymentStatus === "correction_requested" &&
      r.j.registrationStatus === "pending_payment",
    r,
  );
  let em = await q(
    "select status,subject from email_logs where team_id=$1 and email_type='payment_correction_requested'",
    [a1.id],
  );
  ok(
    "a correction request sends one email",
    em.length === 1 && em[0].status === "sent",
    em,
  );
  m = await M();
  ok(
    "correction is separate from pending and revenue",
    m.payments.correctionRequested >= 1,
    m.payments,
  );
  const re = (t, x = {}) =>
    fn("submit-round2-payment", {
      round: 1,
      teamId: t.team_id,
      email: t.email,
      payment: {
        transactionId: x.txn || t.txn,
        screenshotBase64: png,
        screenshotMime: "image/png",
      },
      ...x.b,
    });
  ok(
    "resubmission needs the leader email",
    (await re({ ...a1, email: "no@x.co" })).s === 404,
  );
  r = await re(a1, { txn: c1.txn });
  ok("resubmission with a used transaction ID → 409", r.s === 409, r);
  const rr = await Promise.all([re(a1), re(a1)]);
  ok(
    "double resubmission: one saved",
    rr.filter((x) => x.s === 200).length === 1,
    rr,
  );
  let p = (await q("select * from payments where id=$1", [a1.p.id]))[0];
  ok(
    "resubmitted: same payment, under review, old decision cleared",
    p.payment_status === "under_review" &&
      !p.rejection_reason &&
      !p.reviewed_at &&
      !p.verification_started_at &&
      +p.amount === 200,
    p,
  );
  r = await pay(a1.p.id, "reject", {
    reason: "Not in the bank statement",
    reasonCode: "Payment not received",
  });
  ok("reject after resubmission", r.j.registrationStatus === "rejected", r);
  const m2 = await M();
  ok(
    "rejected excluded from revenue and confirmed",
    m2.payments.verifiedRevenue === m1.payments.verifiedRevenue &&
      m2.registration.confirmed === m1.registration.confirmed,
    m2,
  );
  r = await re(a1);
  ok(
    "rejected Round 1 payment cannot be resubmitted",
    r.s === 409 &&
      (
        await q("select registration_status s from teams where id=$1", [a1.id])
      )[0].s === "rejected",
    r,
  );
  r = await pay(a1.p.id, "approve", {
    ...yes(200),
    overrideReason: "Found it in the statement",
  });
  ok(
    "an admin can still approve it",
    r.j.registrationStatus === "confirmed",
    r,
  );
  r = await re(a1);
  ok("no resubmission after approval", r.s === 409, r);
  {
    const n = (
      await q(
        "select action from audit_log where entity_id=$1 order by created_at",
        [a1.p.id],
      )
    ).map((x) => x.action);
    ok(
      "full history kept",
      [
        "payment_submitted",
        "payment_correction_requested",
        "payment_resubmitted",
        "payment_rejected",
        "payment_approved",
      ].every((x) => n.includes(x)),
      n,
    );
  }
  em = await q(
    "select email_type from email_logs where team_id=$1 order by created_at",
    [a1.id],
  );
  ok(
    "emails: correction, notice to the reviewer, verified; none for the rejection",
    em.map((x) => x.email_type).join() ===
      "payment_correction_requested,resubmission_notice,payment_approved",
    em,
  );
  // ---- database guards even for the service role
  const db = async (s) => {
    try {
      await q(s);
      return null;
    } catch (e) {
      return e.message;
    }
  };
  ok(
    "DB: approved payment cannot be changed",
    /ALREADY_VERIFIED/.test(
      await db(`update payments set amount=1 where id='${a1.p.id}'`),
    ),
  );
  ok(
    "DB: approved payment cannot be re-opened",
    /ALREADY_VERIFIED/.test(
      await db(
        `update payments set payment_status='under_review' where id='${a1.p.id}'`,
      ),
    ),
  );
  const u1 = await team();
  ok(
    "DB: team cannot be confirmed without a verified payment",
    /NOT_CONFIRMABLE/.test(
      await db(
        `update teams set registration_status='confirmed' where id='${u1.id}'`,
      ),
    ),
  );
  ok(
    "DB: confirmed team cannot be un-confirmed",
    /ALREADY_CONFIRMED/.test(
      await db(
        `update teams set registration_status='rejected' where id='${a1.id}'`,
      ),
    ),
  );
  ok(
    "DB: audit log cannot be edited",
    /APPEND_ONLY/.test(await db("update audit_log set action='x'")),
  );
  ok(
    "DB: audit log cannot be deleted",
    /APPEND_ONLY/.test(await db("delete from audit_log")),
  );
  ok(
    "DB: deleting an auth user keeps their audit entries",
    await (async () => {
      const c = await pg.connect();
      try {
        await c.query("begin");
        const u = (
          await c.query(
            "insert into auth.users(email) values('gone@x') returning id",
          )
        ).rows[0].id;
        await c.query(
          "insert into audit_log(actor_user_id,actor_email,actor_role,action,entity) values($1,'gone@x','admin','t','t')",
          [u],
        );
        await c.query("delete from auth.users where id=$1", [u]);
        return (
          (
            await c.query(
              "select 1 from audit_log where actor_email='gone@x' and actor_user_id is null",
            )
          ).rowCount === 1
        );
      } catch (e) {
        return false;
      } finally {
        await c.query("rollback");
        c.release();
      }
    })(),
  );
  // incomplete team cannot be approved
  {
    const c = await pg.connect();
    try {
      await c.query("begin");
      await c.query("alter table team_members disable trigger all");
      await c.query(
        "delete from team_members where team_id=$1 and member_number=4",
        [u1.id],
      );
      let e;
      const u = (await c.query("select user_id from admin_users limit 1"))
        .rows[0].user_id;
      try {
        await c.query(
          "select * from decide_payment($1,'approved',$2,'a',null,null,150,current_date)",
          [u1.p.id, u],
        );
      } catch (x) {
        e = x;
      }
      ok(
        "incomplete team cannot be approved",
        /AMOUNT_MISMATCH|INCOMPLETE/.test(e?.message),
        e?.message,
      );
    } finally {
      await c.query("rollback");
      c.release();
    }
  }
  // ---- RLS: browser access with the lead and anonymous keys
  const rest = async (t, tok, o = {}) => {
    const x = await fetch(B + "/rest/v1/" + t, {
      ...o,
      headers: {
        authorization: "Bearer " + (tok || AN),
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
    "ppt_submissions",
    "system_events",
    "audit_log",
    "email_logs",
    "admin_users",
    "payment_verifiers",
  ])
    for (const [n, tok] of [
      ["lead", L],
      ["anonymous", AN],
    ]) {
      r = await rest(t + "?select=*", tok);
      ok(
        `RLS: ${n} cannot read ${t}`,
        !Array.isArray(r.j) || r.j.length === 0,
        r.s,
      );
    }
  for (const [n, tok] of [
    ["admin", A],
    ["lead", L],
    ["anonymous", AN],
  ]) {
    r = await rest("payments?id=eq." + u1.p.id, tok, {
      method: "PATCH",
      body: '{"payment_status":"approved"}',
    });
    p = (
      await q("select payment_status s from payments where id=$1", [u1.p.id])
    )[0];
    ok(
      `RLS: ${n} browser cannot change a payment`,
      r.s >= 400 && p.s === "under_review",
      r,
    );
    r = await rest("rpc/decide_payment", tok, {
      method: "POST",
      body: JSON.stringify({
        p_payment: u1.p.id,
        p_decision: "approved",
        p_actor: L0,
        p_actor_email: "x",
      }),
    });
    ok(`RLS: ${n} browser cannot call decide_payment`, r.s >= 400, r);
  }
  // ---- lead scope
  for (const a of [
    "overview",
    "export",
    "analytics",
    "report",
    "audit_list",
    "coordinator_update",
    "team_shortlist",
    "feature_set",
    "operations",
    "team_details",
  ])
    ok(
      "lead refused: admin-api " + a,
      (await fn("admin-api", { action: a }, L)).s === 403,
    );
  for (const f of ["email-admin", "certificate-api"])
    ok("lead refused: " + f, (await fn(f, { action: "list" }, L)).s === 403);
  r = await fn("coordinator-api", { action: "teams_list" }, L);
  ok(
    "lead sees only cyber teams, with stage",
    r.j.teams.length > 0 &&
      r.j.teams.every((t) => t.domain_id === "cyber" && t.stage) &&
      r.j.teams.find((t) => t.id === c1.id).stage === "CONFIRMED",
    r,
  );
  ok(
    "lead list has no contact, payment or amount data",
    !/@example|98765|transaction|amount|payment_status|payments/.test(
      JSON.stringify(r.j),
    ),
    JSON.stringify(r.j).match(
      /.{30}(@example|98765|transaction|amount|payment)/,
    ),
  );
  r = await fn("coordinator-api", { action: "team_details", teamId: a1.id }, L);
  ok("lead cannot open another domain", r.s === 404, r);
  r = await fn(
    "coordinator-api",
    { action: "submission_save", teamId: a1.id, externalUrl: "https://x.co/a" },
    L,
  );
  ok("lead cannot write to another domain", r.s === 404, r);
  r = await fn(
    "coordinator-api",
    {
      action: "evaluation_save",
      teamId: c1.id,
      status: "completed",
      score: 80,
      recommended: true,
    },
    L,
  );
  ok("evaluation needs a PPT first", r.s === 409, r);
  r = await fn(
    "coordinator-api",
    {
      action: "submission_save",
      teamId: c1.id,
      fileName: "deck.pptx",
      fileBase64: pdf,
    },
    L,
  );
  ok("wrong file content refused", r.s === 422, r);
  r = await fn(
    "coordinator-api",
    {
      action: "submission_save",
      teamId: c1.id,
      externalUrl: "javascript:alert(1)",
    },
    L,
  );
  ok("unsafe link refused", r.s === 422, r);
  r = await fn(
    "coordinator-api",
    {
      action: "submission_save",
      teamId: c1.id,
      fileName: "deck.pdf",
      fileBase64: pdf,
    },
    L,
  );
  ok(
    "lead records a PPT",
    r.s === 200 && r.j.submission.file_name === "deck.pdf",
    r,
  );
  r = await fn(
    "coordinator-api",
    { action: "submission_url", teamId: c1.id },
    L,
  );
  ok("lead opens the PPT", !!r.j.url, r);
  r = await fn(
    "coordinator-api",
    {
      action: "evaluation_save",
      teamId: c1.id,
      status: "completed",
      score: 101,
      recommended: true,
    },
    L,
  );
  ok("score over 100 refused", r.s === 422, r);
  r = await fn(
    "coordinator-api",
    {
      action: "evaluation_save",
      teamId: c1.id,
      status: "completed",
      score: 80,
    },
    L,
  );
  ok("completing needs a recommendation", r.s === 422, r);
  r = await fn(
    "coordinator-api",
    {
      action: "evaluation_save",
      teamId: c1.id,
      status: "completed",
      score: 82,
      recommended: true,
      notes: "CONFIDENTIAL-XYZ",
    },
    L,
  );
  ok("lead completes evaluation", r.s === 200, r);
  r = await fn("admin-api", { action: "team_details", teamId: c1.id }, A);
  ok(
    "admin sees notes, payments and timeline",
    r.j.submission.evaluation_notes === "CONFIDENTIAL-XYZ" &&
      r.j.payments.length === 1 &&
      r.j.timeline.some(
        (t) =>
          t.action === "evaluation_updated" &&
          t.actor_role === "lab_tech_lead" &&
          t.new_value.score === 82,
      ) &&
      r.j.team.stage === "CONFIRMED",
    r,
  );
  ok(
    "confidential notes are not in the audit log",
    (
      await q(
        "select 1 from audit_log where to_jsonb(audit_log)::text like '%CONFIDENTIAL-XYZ%'",
      )
    ).length === 0,
  );
  r = await fn("get-registration", { teamId: c1.team_id, email: c1.email });
  ok(
    "team lookup never shows the evaluation",
    !/CONFIDENTIAL|score|recommend|evaluation/i.test(JSON.stringify(r.j)),
    r,
  );
  r = await fn("coordinator-api", { action: "team_details", teamId: c1.id }, L);
  ok(
    "lead details: no payment or contact data",
    r.s === 200 &&
      r.j.payments.length === 0 &&
      !/@example|98765|payment_|transaction/.test(JSON.stringify(r.j)),
    r,
  );
  r = await fn("coordinator-api", { action: "analytics" }, L);
  ok(
    "lead analytics: own domain, no revenue",
    r.j.analytics.domains.every((d) => d.domainId === "cyber") &&
      !/revenue|amount/i.test(JSON.stringify(r.j)),
    r,
  );
  r = await fn(
    "coordinator-api",
    { action: "team_shortlist", id: c1.id, shortlisted: true },
    L,
  );
  ok("lead cannot shortlist", r.s === 400, r);
  r = await fn(
    "admin-api",
    { action: "team_shortlist", id: c1.id, shortlisted: true },
    A,
  );
  ok("admin shortlists", r.s === 200, r);
  r = await fn(
    "coordinator-api",
    {
      action: "evaluation_save",
      teamId: c1.id,
      status: "completed",
      score: 10,
      recommended: false,
    },
    L,
  );
  ok("evaluation locked after shortlisting", r.s === 409, r);
  // round 2
  const r2 = (x = {}) =>
    fn("submit-round2-payment", {
      teamId: c1.team_id,
      email: c1.email,
      payment: {
        transactionId: x.txn || "9" + String(++k).padStart(11, "0"),
        screenshotBase64: png,
        screenshotMime: "image/png",
      },
    });
  r = await r2();
  ok("Round 2 submitted", r.s === 200 && r.j.amount === 4000, r);
  const p2 = (
    await q("select id from payments where team_id=$1 and round=2", [c1.id])
  )[0].id;
  r = await pay(p2, "details");
  ok(
    "Round 2 expected is ₹4,000 for 5 members",
    r.j.expectedAmount === 4000,
    r,
  );
  r = await pay(p2, "approve", yes(800));
  ok("Round 2 with only ₹800 refused", r.s === 422, r);
  r = await pay(p2, "request_correction", {
    reason: "Blurred",
    reasonCode: "Screenshot unclear",
  });
  ok(
    "Round 2 correction keeps the registration",
    r.j.registrationStatus === "confirmed",
    r,
  );
  r = await r2();
  ok("Round 2 corrected", r.s === 200, r);
  const m3 = await M();
  r = await pay(p2, "approve", yes(4000));
  const m4 = await M();
  ok(
    "Round 2 approval: +₹4,000, confirmed teams unchanged",
    m4.payments.round2Revenue === m3.payments.round2Revenue + 4000 &&
      m4.registration.confirmed === m3.registration.confirmed,
    [m3, m4],
  );
  // ---- accuracy against independent SQL
  const S = (
    await q(`with c as (select t.id from teams t where registration_status='confirmed' and team_size=(select count(*) from team_members m where m.team_id=t.id) and exists(select 1 from payments p where p.team_id=t.id and round=1 and payment_status='approved'))
  select (select count(*) from c)::int confirmed,(select count(distinct (case when college_type='Other' then lower(trim(college_name)) else 'srkr' end,lower(trim(registration_number)))) from team_members where team_id in (select id from c))::int people,
  (select sum(amount) from payments where payment_status='approved')::int rev,(select sum(amount) from payments where payment_status='approved' and round=2)::int rev2,(select count(*) from payments where payment_status in ('pending','under_review'))::int pend,(select count(*) from payments where payment_status='rejected')::int rej,(select sum(amount) from payments where payment_status in ('pending','under_review','correction_requested'))::int unv,(select count(*) from teams where shortlisted_at is not null)::int sl,(select count(*) from ppt_submissions)::int ppt`)
  )[0];
  m = await M();
  ok(
    "metrics match SQL",
    S.confirmed === m.registration.confirmed &&
      S.people === m.registration.confirmedParticipants &&
      S.rev === m.payments.verifiedRevenue &&
      S.rev2 === m.payments.round2Revenue &&
      S.pend === m.payments.pendingVerification &&
      S.rej === m.payments.rejected &&
      S.unv === m.payments.unverifiedAmount &&
      S.sl === m.evaluation.shortlisted &&
      S.ppt === m.evaluation.received,
    [S, m],
  );
  r = (await fn("admin-api", { action: "analytics" }, A)).j.analytics;
  const sm = (a, f) => a.reduce((x, y) => x + f(y), 0);
  ok(
    "analytics agree with metrics",
    sm(r.revenueTrend, (d) => d.round1 + d.round2) ===
      m.payments.verifiedRevenue &&
      r.totals.confirmed === m.registration.confirmed &&
      sm(r.domains, (d) => d.confirmed) === m.registration.confirmed &&
      r.totals.started === m.registration.started &&
      sm(r.registrationTrend, (d) => d.submitted) === r.totals.submitted,
    [r.totals, m.registration],
  );
  ok(
    "rejection reasons and turnaround are real",
    r.rejectionReasons.some((x) => x.reason === "Payment not received") &&
      r.turnaround.decisions > 0 &&
      r.leadActivity.some((l) => l.email === "lead@test.local"),
    [r.rejectionReasons, r.turnaround, r.leadActivity],
  );
  r = (
    await fn(
      "admin-api",
      { action: "analytics", filters: { domain: "cyber" } },
      A,
    )
  ).j.analytics;
  const cy = (
    await q("select count(*)::int n from teams where domain_id='cyber'")
  )[0].n;
  ok(
    "domain filter",
    r.totals.submitted === cy && r.domains.length === 1,
    r.totals,
  );
  r = (await fn("admin-api", { action: "analytics", filters: { round: 2 } }, A))
    .j.analytics;
  ok(
    "round filter",
    r.revenue.round1 === 0 && r.revenue.round2 === S.rev2,
    r.revenue,
  );
  r = (
    await fn(
      "admin-api",
      {
        action: "analytics",
        filters: { from: "2020-01-01", to: "2020-01-02" },
      },
      A,
    )
  ).j.analytics;
  ok(
    "empty date range gives zeros",
    r.totals.submitted === 0 &&
      r.revenue.round1 === 0 &&
      r.turnaround.medianHours === null &&
      r.successRatio === null,
    r,
  );
  // a final submission counts once
  m = await M();
  await fn("submit-registration", reg());
  const after = await M();
  ok(
    "a submitted registration raises the count by one",
    after.registration.started === m.registration.started + 1 &&
      after.registration.complete === m.registration.complete + 1 &&
      after.registration.incomplete === m.registration.incomplete,
    [m.registration, after.registration],
  );
  // forms that were never submitted
  m = await M();
  const dn = "Draft " + k;
  await fn("generate-team-id", { teamName: dn, teamSize: 4 });
  const listed = (await fn("admin-api", { action: "export" }, A)).j;
  ok(
    "a form that was not submitted is not shown or counted",
    JSON.stringify((await M()).registration) ===
      JSON.stringify(m.registration) && !JSON.stringify(listed).includes(dn),
    m.registration,
  );
  const ids = (name) =>
    q(
      "select used_at is not null used from team_id_reservations where team_name=$1",
      [name],
    );
  await q(
    "update team_id_reservations set expires_at=now()-interval '1 day' where team_name=$1 or used_at is not null",
    [dn],
  );
  const used = async () =>
    (
      await q(
        "select count(*)::int n from team_id_reservations where used_at is not null",
      )
    )[0].n;
  const usedBefore = await used();
  await fn("generate-team-id", { teamName: "Other " + k, teamSize: 4 });
  ok(
    "once expired it is deleted; open forms and submitted teams are kept",
    (await ids(dn)).length === 0 &&
      (await ids("Other " + k)).length === 1 &&
      (await used()) === usedBefore,
    [usedBefore],
  );
  // reports
  const types = [
    "confirmed_registrations",
    "verified_payments",
    "pending_payments",
    "rejected_payments",
    "incomplete_registrations",
    "round_revenue",
    "domain_teams",
    "ppt_submissions",
    "evaluation_progress",
    "lead_activity",
    "audit_activity",
    "verifier_activity",
    "emails_sent",
    "email_failures",
  ];
  const rep = {};
  await Promise.all(
    types.map(async (t) => {
      const x = await fn("admin-api", { action: "report", type: t }, A);
      rep[t] = x.j;
      ok(
        "report " + t,
        x.s === 200 &&
          x.j.columns.length > 0 &&
          x.j.rows.every((w) => w.length === x.j.columns.length),
        x,
      );
    }),
  );
  ok(
    "confirmed report = confirmed count",
    rep.confirmed_registrations.rows.length === m.registration.confirmed,
    rep.confirmed_registrations.rows.length,
  );
  const ai = rep.verified_payments.columns.indexOf("Verified Amount (INR)");
  ok(
    "verified payments report = revenue",
    sm(rep.verified_payments.rows, (w) => +w[ai]) ===
      m.payments.verifiedRevenue,
  );
  ok(
    "revenue report separates verified and unverified",
    rep.round_revenue.rows[0][3] + rep.round_revenue.rows[1][3] ===
      m.payments.verifiedRevenue &&
      rep.round_revenue.columns.some((c) => /Unverified/.test(c)),
    rep.round_revenue,
  );
  ok(
    "exports are audited",
    (
      await q(
        "select count(*)::int n from audit_log where action='report_exported'",
      )
    )[0].n >= 11,
  );
  // audit
  const su = await q(
    "select actor_role r,count(*)::int n from audit_log where action='signed_in' and actor_email in ('admin@test.local','lead@test.local') group by 1",
  );
  ok("admin and lead sign-ins recorded", su.length === 2, su);
  r = await fn("admin-api", { action: "audit_list", role: "lab_tech_lead" }, A);
  ok(
    "audit role filter",
    r.j.entries.length > 0 &&
      r.j.entries.every((e) => e.actor_role === "lab_tech_lead"),
    r,
  );
  r = await fn(
    "admin-api",
    { action: "audit_list", search: "payment approved" },
    A,
  );
  ok(
    "audit search",
    r.j.entries.length > 0 &&
      r.j.entries.every((e) => e.action === "payment_approved"),
    r,
  );
  r = await fn(
    "admin-api",
    { action: "audit_list", search: "x),actor_role.eq.(admin" },
    A,
  );
  ok("audit search cannot inject a filter", r.s === 200, r);
  const cid = (
    await q("select id from lab_tech_leads where email='lead@test.local'")
  )[0].id;
  await fn(
    "admin-api",
    {
      action: "coordinator_update",
      id: cid,
      assignedDomains: ["cyber", "web"],
    },
    A,
  );
  const au = (
    await q(
      "select previous_value p,new_value n from audit_log where action='lead_updated' and entity_id=$1 order by created_at desc limit 1",
      [cid],
    )
  )[0];
  ok(
    "role assignment change stores old and new",
    au.p.assigned_domains.length === 1 && au.n.assigned_domains.length === 2,
    au,
  );
  // operations
  await q(
    "insert into system_events(source,level,message,status_code) values('submit-registration','error','boom',500)",
  );
  r = await fn("coordinator-api", { action: "operations" }, L);
  ok(
    "lead sees operations",
    r.s === 200 &&
      r.j.services.find((x) => x.id === "database").status === "healthy" &&
      r.j.functions.length === 11 &&
      r.j.functions.every((f) => f.status === "healthy") &&
      r.j.events.some((e) => e.message === "boom"),
    r,
  );
  ok(
    "operations warn about the failure",
    r.j.services.find((x) => x.id === "registration").status === "warning",
    r.j.services,
  );
  const sv = fs.readFileSync("svc", "utf8").trim();
  const env = fs
    .readFileSync("fnenv", "utf8")
    .split(/\s+/)
    .filter((x) => /PASSWORD|SECRET/.test(x))
    .map((x) => x.split("=")[1]);
  const js = JSON.stringify(r.j);
  ok(
    "operations expose no secret",
    !js.includes(sv) && env.every((v) => !js.includes(v)),
    env.length,
  );
  ok(
    "duplicate submissions were logged as warnings",
    (
      await q(
        "select 1 from system_events where level='warning' and status_code=409 limit 1",
      )
    ).length === 1,
  );
  ok(
    "storage usage available",
    Array.isArray(r.j.storage) &&
      r.j.storage.some((b) => b.bucket === "ppt-submissions"),
    r.j.storage,
  );
  await q("update lab_tech_leads set is_active=false where id=$1", [cid]);
  ok(
    "deactivated lead blocked at once",
    (await fn("coordinator-api", { action: "operations" }, L)).s === 403,
  );
  await q("update lab_tech_leads set is_active=true where id=$1", [cid]);
  console.log(summary());
  await pg.end();
})().catch((e) => {
  console.error("CRASH", e);
  process.exit(1);
});
