// Round 2 payments: only an admin opens them; while they are closed nobody can
// pay or see the account. Leaves the settings as it found them.
const fs = require("fs");
const { pg, q, AN, B, png, ok, fn, login, summary } = require("./lib");
const SQL = fs.readFileSync(
  process.env.ROOT + "/supabase/migrations/0019_round2_payment_settings.sql",
  "utf8",
);
(async () => {
  const k = String(Date.now()).slice(-7);
  const ids = {};
  const make = async (role, sql) => {
    const email = `r2s-${role}-${k}@test.local`;
    const [{ id }] = await q(
      "insert into auth.users(email,password) values($1,'password1') returning id",
      [email],
    );
    ids[role] = id;
    if (sql) await q(sql, [id, email]);
    return login(email);
  };
  const A = await make(
    "admin",
    "insert into admin_users(user_id,email) values($1,$2)",
  );
  const others = {
    verifier: await make(
      "verifier",
      "insert into payment_verifiers(user_id,email,full_name) values($1,$2,'R2')",
    ),
    lead: await make(
      "lead",
      "insert into lab_tech_leads(user_id,email,full_name) values($1,$2,'R2')",
    ),
    visitor: null,
  };
  // ---- a selected team
  const code = "UDB27-T-9301",
    email = `r2s1.${k}@example.com`;
  const [{ id: team }] = await q(
    "insert into teams(team_id,team_name,team_size,domain_id,problem_statement_id) values($1,$2,4,'aiml','UDB27-AIML-001') returning id",
    [code, "Settings " + k],
  );
  await q(
    `insert into team_members(team_id,member_number,full_name,year_of_study,branch,registration_number,email,college_type,whatsapp_mobile_number,alternate_mobile_number)
     select $1,i,'Student','2nd Year','IT','RS'||i||'${k}','r2s'||i||'.${k}@example.com','SRKR',case when i=1 then '9876543210' end,case when i=1 then '9876543211' end from generate_series(1,4) i`,
    [team],
  );
  const [pay] = await q(
    "insert into payments(team_id,transaction_id,screenshot_path,amount,payment_status) values($1,$2,'s.png',200,'under_review') returning id",
    [team, "63111" + k],
  );
  await q(
    "select * from decide_payment($1,'approved',$2,'a@test.local',null,null,200,current_date)",
    [pay.id, ids.admin],
  );
  await q(
    "insert into ppt_submissions(team_id,external_url,evaluation_status,score,recommended) values($1,'https://x.example','completed',80,true)",
    [team],
  );
  await q("update teams set shortlisted_at=now() where id=$1", [team]);

  const save = (open, upiId, upiName, token = A) =>
    fn(
      "admin-api",
      { action: "round2_settings_save", open, upiId, upiName },
      token,
    );
  const read = (token = A) =>
    fn("admin-api", { action: "round2_settings" }, token);
  const look = () => fn("get-registration", { teamId: code, email });
  const shown = async () =>
    (await fn("public-content", { action: "round2_status" })).j;
  const submit = (n) =>
    fn("submit-round2-payment", {
      teamId: code,
      email,
      payment: {
        transactionId: `64${n}11${k}`,
        screenshotBase64: png,
        screenshotMime: "image/png",
      },
    });
  const before = (await read()).j;

  for (const [who, token] of Object.entries(others)) {
    const r = [await read(token), await save(false, "", "", token)];
    ok(
      who + " can neither read nor save",
      r.every((x) => x.s === (token ? 403 : 401)),
      r,
    );
  }
  ok("refusals changed nothing", (await shown()).open === true);
  for (const [what, ...args] of [
    ["opening without an account", true, "", ""],
    ["a wrong UPI ID", false, "not a upi id", "Name"],
    ["a UPI ID with more parameters", false, "a@bank&am=1", "Name"],
    ["a missing switch", undefined, "ab@bank", "Name"],
  ])
    ok("refused: " + what, (await save(...args)).s === 422);

  let r = await save(false, " club@bank ", "Club");
  ok(
    "saved and closed",
    r.s === 200 && !r.j.open && r.j.upiId === "club@bank",
    r,
  );
  r = await look();
  ok(
    "closed: the team learns nothing of Round 2",
    r.s === 200 &&
      !r.j.team.round2Open &&
      r.j.round2Payee === null &&
      r.j.round2Payment === null,
    r,
  );
  r = await submit(1);
  const [none] = await q(
    "select count(*)::int n from payments where team_id=$1 and round=2",
    [team],
  );
  ok(
    "closed: a payment sent directly is refused",
    r.s === 403 && /not open/.test(r.j.error) && none.n === 0,
    r,
  );
  r = await shown();
  ok(
    "visitors learn only that it is closed",
    Object.keys(r).sort().join() === "ok,open" && r.open === false,
    r,
  );

  await save(true, "club@bank", "Club");
  r = await look();
  ok(
    "opened: the selected team gets the account",
    r.j.team.round2Open && r.j.round2Payee?.id === "club@bank",
    r,
  );
  r = await submit(2);
  ok("opened: it can pay ₹3,200", r.s === 200 && r.j.amount === 3200, r);
  const log = await q(
    "select details::text d from audit_log where action='round2_payment_settings_changed'",
  );
  ok(
    "the audit log says what changed, not the account",
    log.length >= 2 && !log.some((x) => /club@bank/.test(x.d)),
    log,
  );
  const direct = [];
  for (const token of [AN, others.lead, A]) {
    const res = await fetch(B + "/rest/v1/homepage_feature?id=eq.1", {
      method: "PATCH",
      headers: {
        apikey: AN,
        authorization: "Bearer " + token,
        "content-type": "application/json",
      },
      body: JSON.stringify({ round2_payment_open: false }),
    });
    const see = await fetch(B + "/rest/v1/homepage_feature?select=*", {
      headers: { apikey: AN, authorization: "Bearer " + token },
    });
    direct.push([res.status, /club@bank/.test(await see.text())]);
  }
  ok(
    "browser keys cannot change it, and only an admin's can read it",
    direct.every(([s]) => s >= 400) && !direct[0][1] && !direct[1][1],
    direct,
  );

  // ---- migration
  await q(SQL);
  await q(SQL);
  const kept = (await read()).j;
  await q(SQL.split("[undo]")[1].split("-- [/undo]")[0].replace(/^--/gm, ""));
  const gone = [await shown(), (await look()).j.team?.round2Open];
  await q(SQL);
  await q("notify pgrst, 'reload schema'");
  let back;
  for (let i = 0; i < 20 && !back?.j?.open; i++) {
    await new Promise((done) => setTimeout(done, 250));
    back = await save(true, before.upiId, before.upiName);
  }
  ok(
    "applied twice keeps it; before the migration Round 2 is closed",
    kept.open && gone[0].open === false && gone[1] === false && back.j.open,
    [kept, gone, back],
  );
  console.log(summary());
  await pg.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
