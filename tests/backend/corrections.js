// A payment that needs a correction, from the verifier's decision to the second
// check: emails, the private link, the public status, the same team and payment.
const { pg, q, fs, ok, fn, login, png, reg, today, summary } = require("./lib");
const mails = () =>
  fs
    .readFileSync("mails.jsonl", "utf8")
    .trim()
    .split("\n")
    .map((x) => JSON.parse(x))
    // "Name <address>" → address
    .map((m) => ({ ...m, to: m.to.match(/<(.+)>/)?.[1] ?? m.to }));
const PHONES = ["9000000001", "9000000002"];
(async () => {
  const boss = `corr-admin-${Date.now()}@test.local`;
  await q(
    "with u as (insert into auth.users(email,password) values($1,'password1') returning id) insert into admin_users(user_id,email) select id,$1 from u",
    [boss],
  );
  await q("insert into homepage_feature(id) values(1) on conflict do nothing");
  const A = await login(boss);
  const email = `corr-${Date.now()}@test.local`;
  await q(
    "with u as (insert into auth.users(email,password) values($1,'password1') returning id) insert into payment_verifiers(user_id,email,full_name) select id,$1,'Corr Verifier' from u",
    [email],
  );
  const V = await login(email);
  let r;
  const team = async () => {
    const b = reg();
    const res = await fn("submit-registration", b);
    const [t] = await q(
      "select t.id, t.team_id, t.team_name, p.id pay from teams t join payments p on p.team_id=t.id where t.team_id=$1",
      [res.j.teamId],
    );
    return {
      ...t,
      email: b.members[0].email,
      txn: b.payment.transactionId,
      b,
    };
  };
  const decide = (t, action, x = {}, tok = V) =>
    fn("admin-payment", { action, paymentId: t.pay, ...x }, tok);
  const correct = (t, reason) =>
    decide(t, "request_correction", {
      reason,
      reasonCode: "Screenshot unclear",
    });
  const approve = (t) =>
    decide(t, "approve", {
      receiptConfirmed: true,
      receivedAmount: 200,
      receivedOn: today,
    });
  const status = (t) =>
    fn("get-registration", { action: "payment_status", teamId: t.team_id });
  const to = (address) => mails().filter((m) => m.to === address);
  const tokenIn = (m) => m.html.match(/correct-payment#([\w.-]+)"/)?.[1];
  const utr = () =>
    "7" + String(Date.now() + Math.floor(Math.random() * 1e6)).slice(-11);

  // ---- phone numbers: saved by an admin, nowhere in the code
  const save = (phones, tok) =>
    fn("admin-api", { action: "correction_phones_save", phones }, tok);
  ok(
    "only an admin saves the phone numbers",
    (await save(PHONES, V)).s === 403 && (await save(PHONES)).s >= 401,
  );
  ok(
    "wrong, repeated or too many numbers are refused",
    (await save(["12"], A)).s === 422 &&
      (await save([PHONES[0], PHONES[0]], A)).s === 422 &&
      (
        await save(
          ["1", "2", "3", "4", "5"].map((d) => d.repeat(10)),
          A,
        )
      ).s === 422,
  );
  r = await save([" 90000 00001", "9000000002", ""], A);
  ok("saved without spaces", r.j.phones.join() === PHONES.join(), r);

  // ---- approved
  const a = await team();
  r = await status(a);
  ok(
    "under review: no reason and no phone numbers",
    r.j.paymentStatus === "pending" &&
      !("correction" in r.j) &&
      !/900000000/.test(JSON.stringify(r.j)),
    r,
  );
  r = await approve(a);
  ok("approval answers who got the email", r.j.email?.sentTo === a.email, r);
  let m = to(a.email);
  ok(
    "one short success email with Team ID, name and status",
    m.length === 1 &&
      /Payment Verified Successfully/.test(m[0].subject) &&
      [a.team_id, a.team_name, "Verified", "Save it for future use"].every(
        (x) => m[0].html.includes(x) && m[0].text.includes(x),
      ),
    m,
  );
  ok(
    "it has no correction link, no phone number and no Round 2",
    !/correct-payment|900000000|Round 2/.test(m[0].html + m[0].text),
  );
  r = await status(a);
  ok(
    "verified: no reason and no phone numbers",
    r.j.paymentStatus === "approved" && !("correction" in r.j),
    r,
  );

  // ---- correction required
  const t = await team();
  const before = (
    await q(
      "select (select count(*) from teams)::int t,(select count(*) from payments)::int p",
    )
  )[0];
  const reason =
    'The UTR does not match. Send the "correct" UTR & a clear photo.';
  r = await correct(t, reason);
  ok(
    "correction requested; registration stays",
    r.j.paymentStatus === "correction_requested" &&
      r.j.registrationStatus === "pending_payment" &&
      r.j.email?.sentTo === t.email,
    r,
  );
  m = to(t.email);
  const url = m[0]?.html.match(/href="([^"]*correct-payment[^"]*)"/)?.[1];
  const token = tokenIn(m[0]);
  ok(
    "one correction email: reason, Team ID, name, both numbers",
    m.length === 1 &&
      /Payment Correction Required/.test(m[0].subject) &&
      m[0].text.includes(reason) &&
      [t.team_id, t.team_name, ...PHONES].every(
        (x) => m[0].html.includes(x) && m[0].text.includes(x),
      ) &&
      !/srkreccsibody|Round 2/.test(m[0].html + m[0].text),
    m,
  );
  ok(
    "its button is a link of this payment on the official address",
    url?.startsWith("https://srkrcsi.online/correct-payment#" + t.pay + ".") &&
      m[0].text.includes(url),
    url,
  );
  r = await status(t);
  ok(
    "public status: action needed, exact reason, both numbers, no more",
    r.j.paymentStatus === "correction_required" &&
      r.j.correction.reason === reason &&
      r.j.correction.phones.join() === PHONES.join() &&
      Object.keys(r.j).sort().join() ===
        "correction,message,ok,paymentStatus,teamName",
    r,
  );
  r = await decide(t, "email_preview");
  ok(
    "the reviewer's preview does not show the private link",
    /correct-payment/.test(r.j.email.html) && !r.j.email.html.includes(token),
  );

  // ---- the link
  const open = (correctionToken) => fn("get-registration", { correctionToken });
  r = await open(token);
  ok(
    "the link opens this team only, without contact details",
    r.s === 200 &&
      r.j.team.teamId === t.team_id &&
      r.j.payment.rejectionReason === reason &&
      r.j.correctionPhones.join() === PHONES.join() &&
      !JSON.stringify(r.j).includes(t.email),
    r,
  );
  const other = await team();
  await correct(other, "Wrong amount");
  const otherToken = tokenIn(to(other.email)[0]);
  const sig = token.split(".")[1];
  const forged = [
    other.pay + "." + sig,
    token.slice(0, -2) + (token.endsWith("AA") ? "BB" : "AA"),
    t.pay,
    t.pay + ".",
    "x",
    { a: 1 },
    a.pay + "." + sig,
  ];
  const answers = [];
  for (const f of forged) answers.push((await open(f)).s);
  ok(
    "a changed or made-up link opens nothing",
    answers.every((s) => s >= 400),
    [answers],
  );
  const send = (x, payment = {}) =>
    fn("submit-round2-payment", {
      ...x,
      payment: {
        transactionId: t.txn,
        ...(payment.photo === false
          ? {}
          : { screenshotBase64: png, screenshotMime: "image/png" }),
        ...payment,
      },
    });
  r = await send({ correctionToken: forged[0] });
  ok("nor does it change a payment", r.s === 410, r);
  r = await send({ round: 1, teamId: t.team_id, email: other.email });
  ok("another team's email cannot correct this team", r.s === 404, r);
  await q(
    "update payments set reviewed_at=now()-interval '15 days' where id=$1",
    [other.pay],
  );
  const late = (
    await q("select reviewed_at from payments where id=$1", [other.pay])
  )[0];
  const { createHmac } = require("crypto");
  const expired =
    other.pay +
    "." +
    createHmac(
      "sha256",
      "payment-correction|" + fs.readFileSync("svc", "utf8").trim(),
    )
      .update(other.pay + "|" + late.reviewed_at.toISOString())
      .digest("base64url");
  ok(
    "after 14 days a correctly signed link has expired",
    (await open(expired)).s === 410 && (await open(otherToken)).s === 410,
  );
  await q("update payments set reviewed_at=now() where id=$1", [other.pay]);
  ok(
    "a new decision ends the link of the one before",
    (await open(otherToken)).s === 410,
  );

  // ---- resubmission
  r = await send({ correctionToken: token }, { photo: false });
  ok("sending the same details again is refused", r.s === 422, r);
  r = await send({ correctionToken: token }, { transactionId: a.txn });
  ok("so is another team's transaction ID", r.s === 409, r);
  const [old] = await q("select * from payments where id=$1", [t.pay]);
  const fresh = utr();
  const n = mails().length;
  const two = await Promise.all([
    send({ correctionToken: token }, { transactionId: fresh, photo: false }),
    send({ correctionToken: token }, { transactionId: fresh, photo: false }),
  ]);
  ok(
    "a new transaction ID is enough; a double click counts once",
    two.filter((x) => x.s === 200).length === 1 &&
      two.find((x) => x.s === 200).j.teamId === t.team_id,
    two,
  );
  const [now] = await q(
    "select p.*, t.team_id code, t.registration_status rs from payments p join teams t on t.id=p.team_id where p.team_id=$1",
    [t.id],
  );
  ok(
    "same Team ID and payment, pending again, first screenshot kept",
    now.id === t.pay &&
      now.code === t.team_id &&
      now.rs === "pending_payment" &&
      now.payment_status === "under_review" &&
      now.transaction_id === fresh &&
      now.screenshot_path === old.screenshot_path &&
      now.resubmitted_at &&
      !now.verification_started_at,
    now,
  );
  const after = (
    await q(
      "select (select count(*) from teams)::int t,(select count(*) from payments)::int p",
    )
  )[0];
  ok(
    "no second registration and no second payment",
    after.t === before.t + 1 && after.p === before.p + 1,
    [before, after],
  );
  m = mails().slice(n);
  ok(
    "one email, to the verifier who asked; none to the team",
    m.length === 1 &&
      m[0].to === email &&
      m[0].text.includes(t.team_id) &&
      /\/verifier/.test(m[0].html),
    m,
  );
  ok(
    "the used link is closed for reading and sending",
    (await open(token)).s === 410 &&
      (await send({ correctionToken: token }, { transactionId: utr() })).s ===
        410,
  );
  r = await status(t);
  ok(
    "public status is under review again, without reason and numbers",
    r.j.paymentStatus === "pending" && !("correction" in r.j),
    r,
  );
  const queue = async () =>
    (await fn("admin-payment", { action: "queue" }, V)).j.payments.find(
      (p) => p.id === t.pay,
    );
  r = await queue();
  ok(
    "the queue marks it as corrected",
    r.payment_status === "under_review" && r.resubmitted_at,
    r,
  );
  r = await decide(t, "details");
  ok(
    "the verifier sees the new details and the first reason",
    r.j.payment.transaction_id === fresh &&
      r.j.history.some((h) => JSON.stringify(h.details ?? {}).includes("UTR")),
    r.j.history,
  );

  // ---- a second round by Team ID and email, with a photo; then verified
  await correct(t, "The photo is cut off");
  m = to(t.email);
  ok(
    "the second correction has its own email and link",
    m.length === 2 && tokenIn(m[1]) !== token && (await open(token)).s === 410,
  );
  r = await send({ round: 1, teamId: t.team_id, email: t.email });
  ok("a new photo with the Team ID and email works too", r.s === 200, r);
  r = await approve(t);
  m = to(t.email);
  ok(
    "then it is verified: three emails in all, in order",
    r.j.registrationStatus === "confirmed" &&
      m.length === 3 &&
      /Verified Successfully/.test(m[2].subject),
    m.map((x) => x.subject),
  );
  ok(
    "a verified payment cannot be corrected by the team",
    (await send({ round: 1, teamId: t.team_id, email: t.email })).s === 409 &&
      (await open(tokenIn(m[1]))).s === 410,
  );

  // ---- rejecting
  const x = await team();
  r = await decide(x, "reject", { reason: "Fraud", reasonCode: "Other" });
  ok("a verifier cannot reject", r.s === 403, r);
  const c0 = mails().length;
  r = await decide(x, "reject", { reason: "Fraud", reasonCode: "Other" }, A);
  ok(
    "an admin can; the email waits for the preview",
    r.j.paymentStatus === "rejected" &&
      r.j.email === null &&
      mails().length === c0,
    r,
  );
  r = await send({ round: 1, teamId: x.team_id, email: x.email });
  const s = await status(x);
  ok(
    "a rejection is final and shows no reason or numbers in public",
    r.s === 409 && s.j.paymentStatus === "rejected" && !("correction" in s.j),
    [r, s],
  );

  // ---- mail server down
  const f = await team();
  fs.writeFileSync("refuse", "1");
  r = await correct(f, "Blurred");
  const c = await status(f);
  ok(
    "a failed email does not undo the decision and is reported",
    r.s === 200 &&
      r.j.email.sentTo === null &&
      /not sent/.test(r.j.email.error) &&
      c.j.correction.reason === "Blurred",
    r,
  );
  r = await send(
    { round: 1, teamId: f.team_id, email: f.email },
    { transactionId: f.txn },
  );
  ok("nor does it stop a team from sending its correction", r.s === 200, r);
  fs.rmSync("refuse");
  const logs = await q(
    "select id, email_type, status from email_logs where payment_id=$1",
    [f.pay],
  );
  ok(
    "both failures are in the log",
    logs.length === 2 && logs.every((l) => l.status === "failed"),
    logs,
  );
  const retry = (type) =>
    fn(
      "email-admin",
      { action: "retry", id: logs.find((l) => l.email_type === type).id },
      A,
    );
  const k = mails().length;
  r = await retry("payment_correction_requested");
  const notice = await retry("resubmission_notice");
  m = mails().slice(k);
  ok(
    "later the old correction email stays unsent, the verifier's goes out",
    r.s !== 200 && notice.s === 200 && m.length === 1 && m[0].to === email,
    [r, notice, m.map((z) => z.to)],
  );

  // ---- the verifier has left: the others are told
  const g = await team();
  await correct(g, "Blurred");
  await q(
    "update payment_verifiers set is_active=false where user_id=(select id from auth.users where email=$1)",
    [email],
  );
  const h = mails().length;
  r = await send(
    { round: 1, teamId: g.team_id, email: g.email },
    { transactionId: g.txn },
  );
  m = mails().slice(h);
  ok(
    "a paused verifier gets nothing; someone else does",
    r.s === 200 &&
      m.length >= 1 &&
      m.every((z) => z.to !== email && z.to !== g.email),
    m.map((z) => z.to),
  );
  await save([], A);
  console.log(summary());
  await pg.end();
})().catch((e) => {
  console.log("CRASH " + e.stack);
  process.exit(1);
});
