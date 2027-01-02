// Registration, Team IDs, payments, leads, tasks, certificates, emails. Runs first.
const fs = require("fs"),
  { Pool } = require("pg");
const pg = new Pool({
  host: "127.0.0.1",
  port: 55432,
  user: "postgres",
  database: "udb",
});
const AN = fs.readFileSync("anon", "utf8").trim();
let pass = 0,
  fail = 0;
const ok = (n, c, x) => {
  c ? pass++ : fail++;
  console.log(
    (c ? "PASS " : "FAIL ") +
      n +
      (c ? "" : "  -> " + JSON.stringify(x)?.slice(0, 300)),
  );
};
const fn = async (n, b, t = AN) => {
  const r = await fetch("http://127.0.0.1:54399/functions/v1/" + n, {
    method: "POST",
    headers: {
      authorization: "Bearer " + t,
      apikey: AN,
      "content-type": "application/json",
    },
    body: JSON.stringify(b),
  });
  let j = {};
  try {
    j = await r.json();
  } catch {}
  return { s: r.status, j };
};
const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
let k = Date.now() % 1e7;
const reg = (o = {}) => {
  k++;
  const size = o.size || 4;
  return {
    team: {
      teamName: o.name || "Team " + k,
      teamSize: size,
      firstYearTeam: false,
      domainId: o.d || "aiml",
      problemStatementId: o.ps || "UDB27-AIML-001",
      claimToken: o.token,
    },
    members: Array.from({ length: size }, (_, i) => ({
      memberNumber: i + 1,
      fullName: (i === 0 && o.leader) || "Member " + (i + 1),
      yearOfStudy: o.year || "2nd Year",
      branch: "IT",
      registrationNumber: "R" + k + i,
      email: `m${i}.${k}@example.com`,
      collegeType: "SRKR",
      collegeName: "",
      ...(i === 0
        ? {
            whatsappMobileNumber: "9876543210",
            alternateMobileNumber: "9876543211",
          }
        : {}),
    })),
    payment: {
      transactionId: o.txn || "5" + String(k).padStart(11, "0"),
      screenshotBase64: png,
      screenshotMime: "image/png",
    },
    ...o.x,
  };
};
(async () => {
  const mk = async (e, t) => {
    const u = (
      await pg.query(
        "insert into auth.users(email,password) values($1,'password1') on conflict(email) do update set password='password1' returning id",
        [e],
      )
    ).rows[0].id;
    if (t)
      await pg.query(
        "insert into admin_users values($1,$2) on conflict do nothing",
        [u, e],
      );
    return (
      await (
        await fetch(
          "http://127.0.0.1:54399/auth/v1/token?grant_type=password",
          {
            method: "POST",
            body: JSON.stringify({ email: e, password: "password1" }),
          },
        )
      ).json()
    ).access_token;
  };
  const A = await mk("admin@test.local", true),
    N = await mk("nobody@test.local", false);
  // team ids
  const ap = async (id, tok) => {
    const q = /-/.test(id)
      ? (await pg.query("select amount::int a from payments where id=$1", [id]))
          .rows[0]
      : null;
    return fn(
      "admin-payment",
      {
        action: "approve",
        paymentId: id,
        receiptConfirmed: true,
        receivedAmount: q?.a || 200,
        receivedOn: new Date().toISOString().slice(0, 10),
      },
      tok,
    );
  };
  const ids = await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      fn("generate-team-id", { teamName: "Conc " + i, teamSize: 4 }),
    ),
  );
  ok(
    "10 concurrent Team IDs all unique",
    new Set(ids.map((x) => x.j.teamId)).size === 10 &&
      ids.every((x) => /^UDB27-T-\d{4,}$/.test(x.j.teamId)),
    ids[0],
  );
  let r = await fn("submit-registration", reg({ token: ids[0].j.claimToken }));
  ok("reserved ID is saved & returned", r.j.teamId === ids[0].j.teamId, r);
  const t1 = r.j.teamId;
  ok(
    "row in DB",
    (
      await pg.query(
        "select count(*) c from teams t join payments p on p.team_id=t.id where t.team_id=$1",
        [t1],
      )
    ).rows[0].c === "1",
  );
  r = await fn("submit-registration", reg({ token: ids[0].j.claimToken }));
  ok("used token falls back to fresh ID", r.s === 200 && r.j.teamId !== t1, r);
  r = await fn("submit-registration", reg());
  ok("no token still gets ID", r.s === 200 && !!r.j.teamId, r);
  const twin = reg({ txn: "55" + String(k % 1e10).padStart(10, "0") });
  await fn("submit-registration", twin);
  r = await fn("submit-registration", reg({ txn: twin.payment.transactionId }));
  ok("duplicate txn → 409", r.s === 409, r);
  r = await fn("submit-registration", reg({ ps: "UDB27-IOT-001" }));
  ok("PS/domain mismatch → 422", r.s === 422, r);
  r = await fn("submit-registration", reg({ leader: "X".repeat(130) }));
  ok("over-long name → 422 not 500", r.s === 422, r);
  r = await fn("submit-registration", {
    team: null,
    members: [null],
    payment: null,
  });
  ok("garbage body → 422", r.s === 422, r);
  r = await fn("submit-registration", {
    ...reg(),
    payment: {
      transactionId: "6" + String(k).padStart(11, "0"),
      screenshotBase64: "!!!notbase64",
      screenshotMime: "image/png",
    },
  });
  ok("bad base64 → 422", r.s === 422, r);
  r = await fn("submit-registration", {
    ...reg(),
    payment: {
      transactionId: "7" + String(k).padStart(11, "0"),
      screenshotBase64: Buffer.from("<html>").toString("base64"),
      screenshotMime: "image/png",
    },
  });
  ok("non-image bytes → 422", r.s === 422, r);
  const dup = reg();
  dup.members[2].registrationNumber = dup.members[1].registrationNumber;
  r = await fn("submit-registration", dup);
  ok("same reg. number twice in team → 422", r.s === 422, r);
  const fy = reg({ year: "1st Year" });
  r = await fn("submit-registration", fy);
  ok(
    "first-year team stored as first year",
    r.s === 200 &&
      (
        await pg.query("select first_year_team f from teams where team_id=$1", [
          r.j.teamId,
        ])
      ).rows[0].f,
    r,
  );
  for (const nm of ["Doe, John", "O'Brien <x@y.zz>", "సాయి రామ్"]) {
    const q = reg({ leader: nm });
    r = await fn("submit-registration", q);
    const p = (
      await pg.query(
        "select p.id from payments p join teams t on t.id=p.team_id where t.team_id=$1",
        [r.j.teamId],
      )
    ).rows[0];
    await fn(
      "admin-payment",
      { action: "reject", paymentId: p.id, reason: "x", reasonCode: "Other" },
      A,
    );
    const l = await fn(
      "admin-payment",
      {
        action: "send_email",
        paymentId: p.id,
        emailType: "payment_rejected",
        recipient: q.members[0].email,
      },
      A,
    );
    ok('manual mail for "' + nm + '"', l.s === 200, l);
  }
  const lk = reg();
  r = await fn("submit-registration", lk);
  const g = await fn("get-registration", {
    teamId: r.j.teamId,
    email: lk.members[0].email,
  });
  ok("status lookup", g.j.payment?.paymentStatus === "under_review", g);
  ok(
    "lookup wrong email → 404",
    (await fn("get-registration", { teamId: r.j.teamId, email: "a@b.co" }))
      .s === 404,
  );
  // admin
  ok(
    "anon blocked from admin-api",
    (await fn("admin-api", { action: "overview" })).s >= 401,
  );
  ok(
    "non-admin blocked",
    (await fn("admin-api", { action: "overview" }, N)).s === 403,
  );
  r = await fn("admin-api", { action: "overview" }, A);
  ok("admin overview", r.s === 200, r);
  const pid = async (code) =>
    (
      await pg.query(
        "select p.id,p.team_id from payments p join teams t on t.id=p.team_id where t.team_id=$1",
        [code],
      )
    ).rows[0];
  const p1 = await pid(t1);
  r = await fn(
    "admin-payment",
    { action: "screenshot_url", paymentId: p1.id },
    A,
  );
  ok("screenshot url", !!r.j.url, r);
  const both = await Promise.all([
    ap(p1.id, A),
    fn(
      "admin-payment",
      { action: "reject", paymentId: p1.id, reason: "x", reasonCode: "Other" },
      A,
    ),
  ]);
  const st = (
    await pg.query(
      "select p.payment_status p,t.registration_status t from payments p join teams t on t.id=p.team_id where p.id=$1",
      [p1.id],
    )
  ).rows[0];
  ok(
    "concurrent approve+reject: one wins, statuses agree",
    both.filter((x) => x.s === 200).length === 1 &&
      { approved: "confirmed", rejected: "rejected" }[st.p] === st.t,
    [both.map((x) => x.s), st],
  );
  const lk2 = await pid(
    lk.t || (await fn("submit-registration", reg())).j.teamId,
  );
  r = await ap(lk2.id, A);
  ok("approve", r.j.registrationStatus === "confirmed", r);
  r = await ap("nope", A);
  ok("bad payment id → 404", r.s === 404, r);
  r = await ap(lk2.id, N);
  ok("non-admin cannot approve", r.s === 403, r);
  // coordinator
  const ce = "c" + k + "@test.local";
  r = await fn(
    "admin-api",
    {
      action: "coordinator_create",
      email: ce,
      fullName: "Coord",
      password: "password1",
    },
    A,
  );
  ok("coordinator create", r.s === 200, r);
  const cid = r.j.coordinator?.id;
  const C = await mk(ce);
  r = await fn(
    "coordinator-api",
    {
      action: "task_create",
      title: "Do it",
      attachmentBase64: png,
      attachmentName: "a.png",
      attachmentMime: "image/png",
    },
    C,
  );
  ok("coordinator task", r.s === 200, r);
  const tid = r.j.task?.id;
  ok(
    "coordinator blocked from admin-api",
    (await fn("admin-api", { action: "overview" }, C)).s === 403,
  );
  r = await fn("public-content", { action: "tasks" });
  ok("pending task not public", !r.j.tasks.some((t) => t.id === tid), r);
  r = await fn(
    "admin-api",
    { action: "task_review", id: tid, decision: "approve" },
    A,
  );
  ok("approve task", r.s === 200, r);
  r = await fn("public-content", { action: "tasks" });
  ok(
    "approved task public",
    r.j.tasks.some((t) => t.id === tid),
    r,
  );
  r = await fn(
    "admin-api",
    { action: "feature_set", feature: "tasks", fallbackToOther: true },
    A,
  );
  ok("feature set", r.j.resolved === "tasks", r);
  // domains
  r = await fn(
    "submit-registration",
    reg({ year: "1st Year", d: "first-year", ps: "UDB27-FY-007" }),
  );
  ok("First-Year track registration", r.s === 200, r);
  const fyT = r.j.teamId;
  r = await fn(
    "submit-registration",
    reg({ d: "first-year", ps: "UDB27-FY-007" }),
  );
  ok("2nd-year team refused on First-Year track", r.s === 422, r);
  r = await fn("coordinator-api", { action: "me" }, C);
  ok(
    "new coordinator has no domains",
    r.j.coordinator?.assigned_domains?.length === 0,
    r,
  );
  r = await fn("coordinator-api", { action: "teams_list" }, C);
  ok(
    "unassigned coordinator sees no teams",
    r.s === 200 && r.j.teams.length === 0,
    r,
  );
  r = await fn(
    "admin-api",
    { action: "coordinator_update", id: cid, assignedDomains: ["nope"] },
    A,
  );
  ok("unknown domain rejected", r.s === 422, r);
  r = await fn(
    "admin-api",
    { action: "coordinator_update", id: cid, assignedDomains: ["first-year"] },
    A,
  );
  ok(
    "admin assigns domain",
    r.j.coordinator?.assigned_domains?.[0] === "first-year",
    r,
  );
  r = await fn(
    "coordinator-api",
    { action: "teams_list", domains: ["aiml"] },
    C,
  );
  ok(
    "coordinator sees only the assigned domain",
    r.j.teams?.length > 0 &&
      r.j.teams.every((t) => t.domain_id === "first-year") &&
      r.j.teams.some((t) => t.team_id === fyT),
    r,
  );
  ok(
    "no contact or payment data in coordinator view",
    !/email|mobile|transaction|registration_number|@example/.test(
      JSON.stringify(r.j),
    ),
    r,
  );
  r = await fn(
    "coordinator-api",
    { action: "coordinator_update", id: cid, assignedDomains: ["aiml"] },
    C,
  );
  ok("coordinator cannot change own domains", r.s >= 400, r);
  r = await fetch(
    "http://127.0.0.1:54399/rest/v1/lab_tech_leads?id=eq." + cid,
    {
      method: "PATCH",
      headers: {
        authorization: "Bearer " + C,
        apikey: AN,
        "content-type": "application/json",
        prefer: "return=representation",
      },
      body: JSON.stringify({ assigned_domains: ["aiml"] }),
    },
  );
  ok(
    "direct table write blocked too",
    (
      await pg.query(
        "select assigned_domains d from lab_tech_leads where id=$1",
        [cid],
      )
    ).rows[0].d[0] === "first-year",
    r.status,
  );
  for (const tb of [
    "teams",
    "team_members",
    "payments",
    "lab_tech_leads",
    "coordinators",
    "payment_verifiers",
    "certificates",
    "email_logs",
    "admin_users",
  ]) {
    const x = await fetch(
      "http://127.0.0.1:54399/rest/v1/" + tb + "?select=*",
      { headers: { authorization: "Bearer " + AN, apikey: AN } },
    );
    const j = await x.json();
    ok("anon cannot read " + tb, !Array.isArray(j) || j.length === 0, j);
  }
  r = await fn(
    "admin-api",
    { action: "coordinator_update", id: cid, isActive: false },
    A,
  );
  ok(
    "deactivated coordinator blocked",
    (await fn("coordinator-api", { action: "me" }, C)).s === 403,
    r,
  );
  r = await fn(
    "admin-api",
    {
      action: "ppt_upload",
      title: "PPT",
      description: "",
      fileName: "a.pptx",
      fileMime: "",
      fileBase64: png,
    },
    A,
  );
  ok("ppt upload", r.s === 200, r);
  const ppt = r.j.item?.id;
  await fn(
    "admin-api",
    { action: "ppt_update", id: ppt, operation: "publish" },
    A,
  );
  await pg.query("update homepage_feature set sample_ppt_visible=true");
  r = await fn("public-content", { action: "ppt_download", id: ppt });
  ok("ppt public download", r.s === 200, r);
  await pg.query("update homepage_feature set sample_ppt_visible=false");
  // email
  r = await fn("email-admin", { action: "list" }, A);
  ok("email list", r.s === 200, r);
  console.log("     smtpConfigured", r.j.smtpConfigured, r.j.stats);
  r = await fn("email-admin", { action: "test_send", to: "t@example.com" }, A);
  ok(
    "test email " + process.env.EXPECT,
    process.env.EXPECT === "sent" ? r.s === 200 : r.s === 502,
    r,
  );
  // certificates
  const extraCert = await pid(
    (await fn("submit-registration", reg())).j.teamId,
  );
  await ap(extraCert.id, A);
  r = await fn("certificate-api", { action: "list" }, A);
  ok("cert list", r.s === 200 && r.j.participants.length >= 4, r);
  const mem = r.j.participants?.[0]?.member_id;
  r = await fn("certificate-api", { action: "generate", memberId: mem }, A);
  console.log(
    "     generate:",
    r.s,
    r.j.error || r.j.certificate?.certificate_id,
  );
  if (process.env.CERT) {
    ok("cert generated", r.s === 200, r);
    const c = r.j.certificate;
    ok(
      "cert url",
      !!(
        await fn(
          "certificate-api",
          { action: "download_url", certificateId: c.id },
          A,
        )
      ).j.url,
    );
    r = await fn("certificate-api", { action: "send", certificateId: c.id }, A);
    ok("cert emailed", r.j.certificate?.email_status === "sent", r);
    r = await fn("certificate-api", { action: "send", certificateId: c.id }, A);
    ok("no double send", r.j.alreadySent, r);
    const ps = (
      await fn("certificate-api", { action: "list" }, A)
    ).j.participants
      .filter((p) => p.certificate?.generation_status !== "generated")
      .slice(0, 4)
      .map((p) => p.member_id);
    r = await fn(
      "certificate-api",
      { action: "generate_bulk", memberIds: ps },
      A,
    );
    ok("bulk generate 4", r.j.generated === 4 && r.j.remaining === 0, r);
    const cs = r.j.results.map((x) => x.certificate.id);
    const n0 = fs.readFileSync("mails.jsonl", "utf8").split("\n").length;
    const two = await Promise.all([
      fn("certificate-api", { action: "send", certificateId: cs[0] }, A),
      fn("certificate-api", { action: "send", certificateId: cs[0] }, A),
    ]);
    r = await fn(
      "certificate-api",
      { action: "send_bulk", certificateIds: cs },
      A,
    );
    ok("bulk send skips the delivered one", r.j.sent === 3, r);
    ok(
      "4 certificates = exactly 4 emails",
      fs.readFileSync("mails.jsonl", "utf8").split("\n").length - n0 === 4,
      two.map((x) => x.j),
    );
    r = await fn(
      "certificate-api",
      { action: "send", certificateId: cs[0], force: true },
      A,
    );
    ok(
      "forced re-send works",
      r.j.certificate?.email_status === "sent" &&
        r.j.certificate.send_attempts === 2,
      r,
    );
    await pg.query("alter table certificates disable trigger all");
    await pg.query(
      "update certificates set email_status='sending',updated_at=now()-interval '1 hour' where id=$1",
      [cs[1]],
    );
    await pg.query("alter table certificates enable trigger all");
    r = await fn(
      "certificate-api",
      { action: "send_bulk", certificateIds: cs },
      A,
    );
    ok("interrupted send is retried", r.j.sent === 1, r);
  }
  if (process.env.EXPECT) {
    const f = (
      await pg.query("select id from email_logs where status='failed' limit 1")
    ).rows[0];
    if (f) {
      r = await fn("email-admin", { action: "retry", id: f.id }, A);
      ok(
        "retry failed mail " + process.env.EXPECT,
        process.env.EXPECT === "sent" ? r.j.status === "sent" : r.s === 502,
        r,
      );
    }
  }

  for (const [d, p, y] of [
    ["aiml", "AIML-001"],
    ["iot", "IOT-001"],
    ["cyber", "CYBER-001"],
    ["web", "WEB-001"],
    ["first-year", "FY-001", "1st Year"],
  ]) {
    r = await fn("submit-registration", reg({ d, ps: "UDB27-" + p, year: y }));
    ok(
      "domain accepted & stored: " + d,
      r.s === 200 &&
        (
          await pg.query("select domain_id d from teams where team_id=$1", [
            r.j.teamId,
          ])
        ).rows[0].d === d,
      r,
    );
  }
  {
    const n = async () =>
      +(await pg.query("select count(*) c from teams")).rows[0].c;
    const b4 = await n();
    for (const [d, p] of [
      ["hma", "HMA-001"],
      ["HMA", "HMA-001"],
      [" hma ", "HMA-001"],
      ["aiml", "HMA-001"],
      ["hma", "AIML-001"],
    ]) {
      r = await fn("submit-registration", reg({ d, ps: "UDB27-" + p }));
      ok(
        "Healthcare API request refused: " + JSON.stringify(d) + "/" + p,
        r.s === 422,
        r,
      );
    }
    ok("Healthcare: no team saved", (await n()) === b4);
  }
  // round 1 / round 2 fees
  const q1 = async (c) =>
    (
      await pg.query(
        "select p.id,p.amount::int a,p.payment_status s,p.round,t.id tid,t.registration_status rs from payments p join teams t on t.id=p.team_id where t.team_id=$1 order by p.round",
        [c],
      )
    ).rows;
  const pend = [];
  for (const [size, fee] of [
    [4, 200],
    [5, 250],
    [6, 300],
  ]) {
    const q = reg({ size });
    q.payment.amount = 1;
    r = await fn("submit-registration", q);
    const row = (await q1(r.j.teamId))[0];
    ok(
      `Round 1: ${size} members = ₹${fee} (client amount ignored)`,
      row?.a === fee && row.round === 1,
      row,
    );
    pend.push({ code: r.j.teamId, email: q.members[0].email, ...row });
  }
  const R2 = (t, o = {}) =>
    fn("submit-round2-payment", {
      teamId: t.code,
      email: t.email,
      amount: 1,
      payment: {
        transactionId: o.txn || "8" + String(++k).padStart(11, "0"),
        amount: 1,
        screenshotBase64: png,
        screenshotMime: "image/png",
      },
      ...o.b,
    });
  const T = pend[2];
  r = await R2(T);
  ok("Round 2 refused when not shortlisted", r.s === 403, r);
  r = await fn(
    "admin-api",
    { action: "team_shortlist", id: T.tid, shortlisted: true },
    A,
  );
  ok("cannot shortlist an unconfirmed team", r.s === 409, r);
  await ap(T.id, A);
  ok(
    "non-admin cannot shortlist",
    (
      await fn(
        "admin-api",
        { action: "team_shortlist", id: T.tid, shortlisted: true },
        N,
      )
    ).s === 403,
  );
  await pg.query(
    "insert into ppt_submissions(team_id,external_url,evaluation_status,score,recommended) values($1,'https://x.example','completed',80,true) on conflict (team_id) do update set evaluation_status='completed'",
    [T.tid],
  );
  r = await fn(
    "admin-api",
    { action: "team_shortlist", id: T.tid, shortlisted: true },
    A,
  );
  ok(
    "admin shortlists confirmed team",
    r.s === 200 && !!r.j.team.shortlisted_at,
    r,
  );
  r = await fn("get-registration", { teamId: T.code, email: T.email });
  ok(
    "lookup: shortlisted, no member data",
    r.j.team?.shortlisted === true &&
      r.j.round2Payment === null &&
      !/@example\.com|98765/.test(JSON.stringify(r.j)),
    r,
  );
  ok(
    "Round 2 wrong email → 404",
    (await R2({ code: T.code, email: "a@b.co" })).s === 404,
  );
  r = await R2(T, {
    b: {
      payment: {
        transactionId: "312345678901",
        screenshotBase64: "",
        screenshotMime: "image/png",
      },
    },
  });
  ok("Round 2 needs a screenshot", r.s === 422, r);
  const two2 = await Promise.all([R2(T), R2(T)]);
  ok(
    "Round 2 double submit: exactly one saved",
    two2.filter((x) => x.s === 200).length === 1 &&
      two2.some((x) => x.s === 409),
    two2,
  );
  let rows = await q1(T.code);
  ok(
    "Round 2 fee is ₹4,800 for 6 members, separate from Round 1",
    rows.length === 2 && rows[1].a === 4800 && rows[0].a === 300,
    rows,
  );
  const st8 = async () => {
    const m = (await fn("admin-api", { action: "overview" }, A)).j.metrics
      .payments;
    return {
      round1Revenue: m.round1Revenue,
      round2Revenue: m.round2Revenue,
      totalRevenue: m.verifiedRevenue,
    };
  };
  const rev0 = await st8();
  const lastMail = () =>
    JSON.parse(fs.readFileSync("mails.jsonl", "utf8").trim().split("\n").pop());
  r = await fn(
    "admin-payment",
    {
      action: "request_correction",
      paymentId: rows[1].id,
      reason: "Blurred screenshot",
      reasonCode: "Other",
    },
    A,
  );
  rows = await q1(T.code);
  ok(
    "Round 2 correction keeps registration confirmed",
    r.s === 200 &&
      rows[0].rs === "confirmed" &&
      rows[1].s === "correction_requested",
    [r, rows],
  );
  r = await fn("get-registration", { teamId: T.code, email: T.email });
  ok(
    "team sees what to correct",
    r.j.round2Payment?.rejectionReason === "Blurred screenshot",
    r,
  );
  r = await R2(T);
  rows = await q1(T.code);
  ok(
    "corrected Round 2 payment can be resubmitted",
    r.s === 200 && rows.length === 2 && rows[1].s === "under_review",
    [r, rows],
  );
  r = await R2(T);
  ok("no second payment while under review", r.s === 409, r);
  r = await ap(rows[1].id, A);
  ok(
    "Round 2 approve",
    r.s === 200 && r.j.registrationStatus === "confirmed",
    r,
  );
  r = await R2(T);
  ok("no payment after approval", r.s === 409, r);
  r = await fn(
    "admin-api",
    { action: "team_shortlist", id: T.tid, shortlisted: false },
    A,
  );
  ok("cannot undo shortlist once paid", r.s === 409, r);
  const rev1 = await st8();
  ok(
    "revenue: Round 2 +4800, Round 1 unchanged",
    rev1.round2Revenue - rev0.round2Revenue === 4800 &&
      rev1.round1Revenue === rev0.round1Revenue &&
      rev1.totalRevenue === rev1.round1Revenue + rev1.round2Revenue,
    [rev0, rev1],
  );
  await fn(
    "admin-payment",
    {
      action: "reject",
      paymentId: pend[0].id,
      reason: "No such transaction",
      reasonCode: "Other",
    },
    A,
  );
  r = await fn("get-registration", {
    teamId: pend[0].code,
    email: pend[0].email,
  });
  ok(
    "Round 1 reject: reason and status stored",
    r.j.payment?.rejectionReason === "No such transaction" &&
      r.j.team.registrationStatus === "rejected",
    r,
  );
  ok(
    "lower-case/garbled Round 2 body → 4xx",
    (
      await fn("submit-round2-payment", {
        teamId: {},
        email: [],
        payment: null,
      })
    ).s === 404,
  );
  const ml = (
    await pg.query(
      "select email_type t,status s,subject from email_logs where team_code=$1 order by created_at",
      [T.code],
    )
  ).rows;
  ok(
    "emails: one per verified or corrected payment, one to the reviewer",
    ml
      .map((x) => x.t)
      .sort()
      .join() ===
      "payment_approved,payment_approved,payment_correction_requested,resubmission_notice" &&
      ml.every((x) => x.s === "sent"),
    ml,
  );
  await pg.query(
    "alter table payments disable trigger payments_round2_eligible",
  );
  {
    let e;
    try {
      await pg.query(
        "insert into payments(team_id,transaction_id,amount,round) values($1,'BADAMT',50,2)",
        [pend[1].tid],
      );
    } catch (x) {
      e = x;
    }
    await pg.query(
      "alter table payments enable trigger payments_round2_eligible",
    );
    ok(
      "database refuses a Round 2 amount other than ₹800 per member",
      /round2_amount/i.test(e?.message),
      e?.message,
    );
  }
  // >1000 rows
  await pg.query(
    `do $$ declare i int; tid uuid; begin for i in 1..260 loop insert into teams(team_id,team_name,team_size,domain_id,problem_statement_id,registration_status) values('UDB27-T-9'||lpad(i::text,4,'0'),'Bulk '||i,4,'aiml','UDB27-AIML-001','confirmed') on conflict do nothing returning id into tid; if tid is not null then insert into payments(team_id,transaction_id,amount,payment_status) values(tid,'BULK'||i,200,'approved'); insert into team_members(team_id,member_number,full_name,year_of_study,branch,registration_number,email,college_type,whatsapp_mobile_number,alternate_mobile_number) select tid,n,'B '||n,'2nd Year','IT','B'||i||n,'b'||i||n||'@x.co','SRKR',case when n=1 then '9876543210' end,case when n=1 then '9876543210' end from generate_series(1,4) n; end if; end loop; end $$`,
  );
  const real = +(await pg.query("select count(*) from team_members")).rows[0]
    .count;
  r = await fn("admin-api", { action: "export" }, A);
  ok(
    "export returns every member",
    r.j.members?.length === real &&
      new Set(r.j.members.map((m) => m.id)).size === real,
    r.j.members?.length,
  );
  r = await fn("certificate-api", { action: "list" }, A);
  ok(
    "certificates list every eligible member",
    r.j.participants?.length >= 1040,
    r.j.participants?.length,
  );
  console.log(`\n${pass} passed, ${fail} failed`);
  await pg.end();
})().catch((e) => {
  console.error("CRASH", e);
  process.exit(1);
});
