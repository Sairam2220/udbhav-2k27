// Migration 0013 on a database that already holds data: nothing stored changes,
// each role can read exactly what it should, the Round 2 rule holds under
// simultaneous decisions, and the documented undo works.
const { Pool } = require("pg"),
  fs = require("fs"),
  path = require("path");
const DIR = process.env.ROOT + "/supabase/migrations/";
const base = { host: "127.0.0.1", port: 55432, user: "postgres" };
let pass = 0,
  fail = 0;
const ok = (n, c, x) => {
  c ? pass++ : fail++;
  console.log(
    (c ? "PASS " : "FAIL ") +
      n +
      (c ? "" : " -> " + JSON.stringify(x)?.slice(0, 500)),
  );
};
(async () => {
  const root = new Pool({ ...base, database: "postgres" });
  await root.query("drop database if exists migration_test");
  await root.query("create database migration_test");
  const pg = new Pool({ ...base, database: "migration_test" });
  const q = async (s, a) => (await pg.query(s, a)).rows;
  await q(
    fs.readFileSync(path.join(__dirname, "../support/prelude.sql"), "utf8"),
  );
  const files = fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  const sql = (f) => fs.readFileSync(DIR + f, "utf8");
  const last = files.find((f) => f.startsWith("0013"));
  for (const f of files.filter((f) => f < "0013")) await q(sql(f));
  // ---- data from before 0013
  const uid = async (e) =>
    (await q("insert into auth.users(email) values($1) returning id", [e]))[0]
      .id;
  const admin = await uid("admin@x.co"),
    lead = await uid("lead@x.co"),
    lead2 = await uid("lead2@x.co"),
    ver = await uid("ver@x.co"),
    plain = await uid("plain@x.co");
  await q("insert into admin_users(user_id,email) values($1,'admin@x.co')", [
    admin,
  ]);
  const L = (
      await q(
        "insert into lab_tech_leads(user_id,email,full_name,assigned_domains) values($1,'lead@x.co','Lead','{aiml}') returning id",
        [lead],
      )
    )[0].id,
    L2 = (
      await q(
        "insert into lab_tech_leads(user_id,email,full_name,assigned_domains) values($1,'lead2@x.co','Lead 2','{web}') returning id",
        [lead2],
      )
    )[0].id;
  await q(
    "insert into payment_verifiers(user_id,email,full_name,is_active) values($1,'ver@x.co','Ver',true)",
    [ver],
  );
  for (const [i, l] of [L, L, L2].entries())
    await q(
      "insert into tasks(task_code,title,description,category,instructions,status,source,lead_id,submitted_by_email,attachment_path) values($1,'Title','d','c','i','approved','lab_tech_lead',$2,'lead@x.co','secret/path.pdf')",
      ["TSK-900" + i, l],
    );
  await q(
    "insert into sample_ppt(title,file_name,file_path,file_mime,file_size,status) values('Deck','d.pptx','secret/d.pptx','application/octet-stream',9,'published')",
  );
  let n = 5000;
  const team = async (o = {}) => {
    n++;
    const t = (
      await q(
        "insert into teams(team_id,team_name,team_size,domain_id,problem_statement_id,registration_status,shortlisted_at) values($1,'Team',4,'aiml','UDB27-AIML-001',$2,$3) returning id",
        [
          "UDB27-T-" + n,
          o.reg || "confirmed",
          o.sel === false ? null : new Date(),
        ],
      )
    )[0].id;
    await q(
      "insert into team_members(team_id,member_number,full_name,year_of_study,branch,registration_number,email,college_type,whatsapp_mobile_number,alternate_mobile_number) select $1,m,'Member','2nd Year','IT','R'||$2||m,'m'||$2||m||'@x.co','SRKR',phone,phone from generate_series(1,4) m, lateral (select case when m=1 then '9876543210' end phone) x",
      [t, String(n)],
    );
    const p = (
      await q(
        "insert into payments(team_id,transaction_id,screenshot_path,amount,round,payment_status) values($1,$2,'s.png',200,1,$3) returning id",
        [t, o.ref || "4000000" + n + "1", o.pay || "approved"],
      )
    )[0].id;
    if (o.eval !== null)
      await q(
        "insert into ppt_submissions(team_id,external_url,evaluation_status,score,recommended) values($1,'https://x.example',$2,80,true)",
        [t, o.eval || "completed"],
      );
    return { t, p, n };
  };
  const r2 = (t, ref, st = "under_review") =>
    q(
      "insert into payments(team_id,transaction_id,screenshot_path,amount,round,payment_status) values($1,$2,'s.png',800,2,$3) returning id",
      [t, ref, st],
    ).then((r) => r[0].id);
  const old = await team({ eval: null });
  const oldR2 = await r2(old.t, "500000000001", "approved");
  await team({ ref: "4123-4567-8901" });
  const tables = (
    await q(
      "select tablename t from pg_tables where schemaname='public' order by 1",
    )
  ).map((x) => x.t);
  const snap = async () => {
    const o = {};
    for (const t of tables)
      o[t] = (
        await q(
          `select count(*)||':'||coalesce(md5(string_agg(x::text,'|' order by x::text)),'') h from public.${t} x`,
        )
      )[0].h;
    return JSON.stringify(o);
  };
  const rights = async () =>
    JSON.stringify([
      await q(
        "select tablename,policyname,roles::text,cmd,qual from pg_policies where schemaname='public' order by 1,2",
      ),
      await q(
        "select table_name,grantee,privilege_type from information_schema.role_table_grants where table_schema='public' and grantee in ('anon','authenticated') order by 1,2,3",
      ),
    ]);
  const s0 = await snap(),
    r0 = await rights();
  // ---- apply
  await q(sql(last));
  ok("applies on a database with data", true);
  ok("not one stored row changed", (await snap()) === s0);
  await q(sql(last));
  ok("applies a second time without effect", (await snap()) === s0);
  // ---- only the intended rights changed
  const pol = async () =>
    new Set(
      (
        await q(
          "select tablename||'/'||policyname p from pg_policies where schemaname='public'",
        )
      ).map((x) => x.p),
    );
  const p1 = await pol();
  const before = new Set(
    JSON.parse(r0)[0].map((x) => x.tablename + "/" + x.policyname),
  );
  ok(
    "exactly the three public policies are gone, none added",
    [...before]
      .filter((x) => !p1.has(x))
      .sort()
      .join() ===
      [
        "homepage_feature/public read homepage_feature",
        "sample_ppt/public read published sample_ppt",
        "tasks/public read published tasks",
      ].join() && [...p1].every((x) => before.has(x)),
    [...before].filter((x) => !p1.has(x)),
  );
  const g0 = new Set(JSON.parse(r0)[1].map((x) => Object.values(x).join("/"))),
    g1 = new Set(
      JSON.parse(await rights())[1].map((x) => Object.values(x).join("/")),
    );
  ok(
    "only the public key lost table rights",
    [...g0]
      .filter((x) => !g1.has(x))
      .every((x) => /^(tasks|sample_ppt|homepage_feature)\/anon\//.test(x)) &&
      [...g1].every((x) => g0.has(x)),
    [[...g0].filter((x) => !g1.has(x)), [...g1].filter((x) => !g0.has(x))],
  );
  ok(
    "row level security is on for every table",
    (
      await q(
        "select 1 from pg_class c join pg_namespace s on s.oid=c.relnamespace where s.nspname='public' and c.relkind='r' and not c.relrowsecurity",
      )
    ).length === 0,
  );
  ok(
    "new functions are for the server only, with a fixed search path",
    (
      await q(
        "select p.proname from pg_proc p where p.proname in ('take_request','round2_eligible','check_round2_eligible') and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute') or not has_function_privilege('service_role',p.oid,'execute') and p.proname<>'check_round2_eligible' or p.proconfig::text not like '%search_path=public%')",
      )
    ).length === 0,
  );
  // ---- who reads what
  const as = async (role, sub, s) => {
    const c = await pg.connect();
    try {
      await c.query("begin");
      await c.query("set local role " + role);
      await c.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify({ sub, role }),
      ]);
      return (await c.query(s)).rows[0].c;
    } catch (e) {
      return e.code;
    } finally {
      await c.query("rollback");
      c.release();
    }
  };
  const cnt = (t) => `select count(*)::int c from public.${t}`;
  const expect = async (who, role, id, want) => {
    const got = {};
    for (const t of Object.keys(want)) got[t] = await as(role, id, cnt(t));
    ok(
      who + " reads " + JSON.stringify(want),
      JSON.stringify(got) === JSON.stringify(want),
      got,
    );
  };
  const NO = "42501";
  await expect("public key", "anon", null, {
    tasks: NO,
    sample_ppt: NO,
    homepage_feature: NO,
    request_limits: NO,
    teams: NO,
    payments: NO,
  });
  await expect("signed-in stranger", "authenticated", plain, {
    tasks: 0,
    sample_ppt: 0,
    homepage_feature: 0,
    request_limits: NO,
    payments: NO,
  });
  await expect("payment verifier", "authenticated", ver, {
    tasks: 0,
    sample_ppt: 0,
    homepage_feature: 0,
    request_limits: NO,
    payments: NO,
  });
  await expect("lead (own tasks only)", "authenticated", lead, {
    tasks: 2,
    sample_ppt: 0,
    homepage_feature: 0,
    request_limits: NO,
    payments: NO,
  });
  await expect("other lead", "authenticated", lead2, { tasks: 1 });
  await expect("admin", "authenticated", admin, {
    tasks: 3,
    sample_ppt: 1,
    homepage_feature: 1,
    request_limits: NO,
    payments: NO,
  });
  await expect("server", "service_role", null, {
    tasks: 3,
    sample_ppt: 1,
    homepage_feature: 1,
    request_limits: 0,
    payments: 3,
  });
  ok(
    "storage files: public key and strangers see nothing",
    (await as("anon", null, "select count(*)::int c from storage.objects")) ===
      0 &&
      (await q("select 1 from pg_policies where schemaname='storage'"))
        .length === 0,
  );
  // ---- Round 2 rule
  const err = (p) =>
    p.then(
      () => null,
      (e) => e.message,
    );
  let i = 600000000000;
  for (const [what, o] of [
    ["Round 1 payment under review", { pay: "under_review" }],
    ["Round 1 payment rejected", { pay: "rejected", reg: "rejected" }],
    ["correction requested", { pay: "correction_requested" }],
    ["registration not confirmed", { reg: "pending_payment" }],
    ["no PPT or evaluation", { eval: null }],
    ["evaluation not started", { eval: "not_started" }],
    ["evaluation in review", { eval: "in_review" }],
    ["not selected", { sel: false }],
  ]) {
    const x = await team(o);
    ok(
      "Round 2 refused: " + what,
      (await err(r2(x.t, String(++i)))) === "TEAM_NOT_SHORTLISTED",
    );
  }
  const good = await team();
  const gp = await r2(good.t, String(++i));
  ok("Round 2 accepted: verified, evaluated and selected", !!gp);
  const today = "(now() at time zone 'Asia/Kolkata')::date";
  const decide = (id, d = "approved") =>
    q(
      `select * from decide_payment($1,$2,$3,'admin@x.co',$4,null,800,${today})`,
      [id, d, admin, d === "approved" ? null : "why"],
    );
  await q(
    "update ppt_submissions set evaluation_status='in_review' where team_id=$1",
    [good.t],
  );
  ok(
    "approval refused once the evaluation is reopened",
    (await err(decide(gp))) === "TEAM_NOT_SHORTLISTED",
  );
  ok(
    "a correction can still be requested",
    (await err(decide(gp, "correction_requested"))) === null,
  );
  await q(
    "update ppt_submissions set evaluation_status='completed' where team_id=$1",
    [good.t],
  );
  await q("select resubmit_payment($1,2::smallint,$2,'n.png')", [
    good.t,
    String(++i),
  ]);
  ok("corrected and approved", (await err(decide(gp))) === null);
  ok(
    "an old Round 2 payment is left alone and can be reopened",
    (await q("select payment_status s from payments where id=$1", [oldR2]))[0]
      .s === "approved" &&
      (await err(
        q("select reopen_payment($1,$2,'admin@x.co','check')", [oldR2, admin]),
      )) === null,
  );
  // ---- Round 1 is taken back while a Round 2 payment is being saved
  {
    const x = await team();
    const a = await pg.connect();
    await a.query("begin");
    await a.query("select reopen_payment($1,$2,'admin@x.co','bank')", [
      x.p,
      admin,
    ]);
    let done = false;
    const late = err(r2(x.t, String(++i))).then((e) => {
      done = true;
      return e;
    });
    await new Promise((r) => setTimeout(r, 400));
    const waited = !done;
    await a.query("commit");
    a.release();
    ok(
      "Round 2 waits for the Round 1 decision being saved, then is refused",
      waited && (await late) === "TEAM_NOT_SHORTLISTED",
      waited,
    );
  }
  {
    let dead = 0;
    for (let j = 0; j < 15; j++) {
      const x = await team();
      const e = await Promise.all([
        err(
          q("select reopen_payment($1,$2,'admin@x.co','bank')", [x.p, admin]),
        ),
        err(r2(x.t, String(++i))),
        err(
          q(
            "update ppt_submissions set evaluation_status='in_review' where team_id=$1",
            [x.t],
          ),
        ),
      ]);
      if (e.some((m) => /deadlock/.test(m || ""))) dead++;
    }
    ok("no deadlocks in 15 three-way races", dead === 0, dead);
  }
  // ---- references and limits
  ok(
    "a saved reference with dashes blocks the plain one",
    /payments_transaction_id_plain_key/.test(
      await err(team({ ref: "412345678901" })),
    ),
  );
  const take = (key, l, c = true) =>
    q("select take_request($1,$2,600,$3) a", [key, l, c]).then((r) => r[0].a);
  const many = await Promise.all([...Array(60)].map(() => take("t", 25)));
  ok(
    "60 simultaneous requests, limit 25: exactly 25 pass",
    many.filter(Boolean).length === 25,
    many.filter(Boolean).length,
  );
  ok(
    "asking does not count",
    (await take("u", 1, false)) &&
      (await take("u", 1, false)) &&
      (await take("u", 1)) &&
      !(await take("u", 1, false)),
  );
  await q(
    "update request_limits set window_start=now()-interval '601 seconds' where key='t'",
  );
  ok(
    "the window opens again",
    (await take("t", 25)) &&
      (await q("select hits from request_limits where key='t'"))[0].hits === 1,
  );
  await q(
    "insert into request_limits select 'old'||g,now()-interval '2 days',1 from generate_series(1,50) g",
  );
  for (let j = 0; j < 900; j++) await take("v", 1e6);
  ok(
    "old counters are cleaned up",
    (
      await q(
        "select count(*)::int c from request_limits where key like 'old%'",
      )
    )[0].c === 0,
  );
  // ---- undo, then a database that already has clashing references
  await q(
    sql(last).split("-- [undo]")[1].split("-- [/undo]")[0].replace(/^--/gm, ""),
  );
  const undone = await rights();
  ok(
    "undo restores the earlier policies and rights",
    undone === r0,
    [r0, undone].map((x) =>
      JSON.parse(x)
        .flat()
        .filter((y) => !(x === r0 ? undone : r0).includes(JSON.stringify(y))),
    ),
  );
  ok(
    "undo removes everything 0013 added",
    (
      await q(
        "select proname n from pg_proc where proname in ('take_request','round2_eligible','check_round2_eligible') union all select relname from pg_class where relname in ('request_limits','payments_transaction_id_plain_key')",
      )
    ).length === 0,
  );
  await team({ ref: "4123.4567.8901", pay: "under_review" });
  await q(sql(last));
  ok(
    "old clashing references: still applies, only that index is skipped",
    (
      await q(
        "select 1 from pg_indexes where indexname='payments_transaction_id_plain_key'",
      )
    ).length === 0 &&
      (
        await q(
          "select 1 from pg_trigger where tgname='payments_round2_eligible'",
        )
      ).length === 1,
  );
  await pg.end();
  await root.query("drop database migration_test");
  await root.end();
  console.log(`${pass} passed, ${fail} failed`);
})().catch((e) => {
  console.log("STOP", e);
  process.exit(1);
});
