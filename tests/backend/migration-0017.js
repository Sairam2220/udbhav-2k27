// Migration 0017 (Round 2: ₹800 per member) on a database that already holds
// Round 2 payments: nothing stored changes, new ones need the exact amount.
const { Pool } = require("pg"),
  fs = require("fs"),
  path = require("path");
const DIR = process.env.ROOT + "/supabase/migrations/",
  base = { host: "127.0.0.1", port: 55432, user: "postgres" };
const ok = (n, c, x) =>
  console.log(
    (c ? "PASS " : "FAIL ") +
      n +
      (c ? "" : " -> " + JSON.stringify(x)?.slice(0, 500)),
  );
(async () => {
  const root = new Pool({ ...base, database: "postgres" });
  await root.query("drop database if exists migration_test_17");
  await root.query("create database migration_test_17");
  const pg = new Pool({ ...base, database: "migration_test_17" }),
    q = async (s, a) => (await pg.query(s, a)).rows,
    fails = (s, a) =>
      q(s, a).then(
        () => null,
        (e) => e.message,
      );
  await q(
    fs.readFileSync(path.join(__dirname, "../support/prelude.sql"), "utf8"),
  );
  const files = fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".sql"))
      .sort(),
    sql = (f) => fs.readFileSync(DIR + f, "utf8"),
    last = files.find((f) => f.startsWith("0017"));
  for (const f of files.filter((f) => f < "0017")) await q(sql(f));
  const [{ id: admin }] = await q(
    "insert into auth.users(email) values('a@x.co') returning id",
  );
  await q("insert into admin_users(user_id,email) values($1,'a@x.co')", [
    admin,
  ]);
  /** A selected team: paid, evaluated, shortlisted. */
  const team = async (n, size) => {
    const [{ id }] = await q(
      "insert into teams(team_id,team_name,team_size,domain_id,problem_statement_id) values($1,$2,$3,'aiml','UDB27-AIML-001') returning id",
      ["UDB27-T-" + n, "Team " + n, size],
    );
    await q(
      `insert into team_members(team_id,member_number,full_name,year_of_study,branch,registration_number,email,college_type,whatsapp_mobile_number,alternate_mobile_number)
       select $1,i,'Student','2nd Year','IT','R${n}'||i,'s${n}'||i||'@x.co','SRKR',case when i=1 then '9876543210' end,case when i=1 then '9876543210' end
       from generate_series(1,$2::int) i`,
      [id, size],
    );
    const [p] = await q(
      "insert into payments(team_id,transaction_id,screenshot_path,amount,payment_status) values($1,$2,'s.png',$3,'under_review') returning id",
      [id, "40000000" + n, size * 50],
    );
    await approve(p.id, size * 50);
    await q(
      "insert into ppt_submissions(team_id,external_url,evaluation_status,score,recommended) values($1,'https://x.example','completed',80,true)",
      [id],
    );
    await q("update teams set shortlisted_at=now() where id=$1", [id]);
    return id;
  };
  const approve = (id, amount) =>
    q(
      "select * from decide_payment($1,'approved',$2,'a@x.co',null,null,$3,current_date)",
      [id, admin, amount],
    );
  const pay2 = async (t, n, amount) =>
    (
      await q(
        "insert into payments(team_id,transaction_id,screenshot_path,amount,round,payment_status) values($1,$2,'s.png',$3,2,'under_review') returning id",
        [t, "50000000" + n, amount],
      )
    )[0].id;
  const old = await team(7001, 4),
    waiting = await team(7002, 5);
  await approve(await pay2(old, 7001, 800), 800);
  const open = await pay2(waiting, 7002, 800);
  const snapshot = async () =>
    JSON.stringify([
      await q("select * from payments order by id"),
      await q("select * from teams order by id"),
      await q("select * from team_members order by id"),
    ]);
  const before = await snapshot();
  await q(sql(last));
  await q(sql(last));
  ok("applied twice, nothing stored changed", (await snapshot()) === before);

  const fees = [];
  for (const [n, size] of [
    [7004, 4],
    [7005, 5],
    [7006, 6],
  ]) {
    const t = await team(n, size);
    const [f] = await q(
      "select expected_payment_amount($1,1::smallint)::int r1, expected_payment_amount($1,2::smallint)::int r2",
      [t],
    );
    fees.push(f.r1, f.r2);
    const wrong = [];
    for (const amount of [800, size * 800 - 800, size * 800 + 800, 1000, null])
      if (
        !(await fails(
          "insert into payments(team_id,transaction_id,amount,round) values($1,'WRONG',$2,2)",
          [t, amount],
        ))
      )
        wrong.push(amount);
    ok(`${size} members: no other amount can be saved`, !wrong.length, wrong);
    await approve(await pay2(t, n, size * 800), size * 800);
  }
  ok(
    "fees: Round 1 unchanged, Round 2 ₹3,200, ₹4,000, ₹4,800",
    fees.join() === "200,3200,250,4000,300,4800",
    fees,
  );
  ok(
    "an old open ₹800 payment cannot be approved",
    /AMOUNT_MISMATCH/.test(
      await approve(open, 800).then(
        () => "",
        (e) => e.message,
      ),
    ),
  );
  await q(
    "select * from decide_payment($1,'correction_requested',$2,'a@x.co','New fee','Amount')",
    [open, admin],
  );
  await q(
    "select * from resubmit_payment($1,2::smallint,'600000007002','n.png')",
    [waiting],
  );
  const [fixed] = await q("select amount::int a from payments where id=$1", [
    open,
  ]);
  await approve(open, 4000);
  ok("its correction asks for the new amount", fixed.a === 4000, fixed);
  const grants = await q(
    "select p.proname from pg_proc p cross join (values ('anon'),('authenticated')) r(n) where p.proname in ('expected_payment_amount','check_round2_amount') and has_function_privilege(r.n,p.oid,'execute')",
  );
  ok("browsers cannot call the functions", !grants.length, grants);

  // ---- undo
  await q("delete from payments where round=2 and amount<>800");
  const kept = await snapshot();
  await q(
    sql(last).split("[undo]")[1].split("-- [/undo]")[0].replace(/^--/gm, ""),
  );
  const [u] = await q(
    "select expected_payment_amount($1,1::smallint)::int r1, expected_payment_amount($1,2::smallint)::int r2",
    [waiting],
  );
  ok(
    "the undo brings the old rule back and keeps the data",
    u.r1 === 250 && u.r2 === 800 && (await snapshot()) === kept,
    u,
  );
  await pg.end();
  await root.query("drop database migration_test_17");
  await root.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
