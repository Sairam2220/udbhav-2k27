// Migration 0015 on a database that already holds clashing teams: it applies,
// changes no row, and only new clashes are refused. The undo works.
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
  await root.query("drop database if exists migration_test_15");
  await root.query("create database migration_test_15");
  const pg = new Pool({ ...base, database: "migration_test_15" }),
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
    last = files.find((f) => f.startsWith("0015"));
  for (const f of files.filter((f) => f < "0015")) await q(sql(f));
  const team = async (n, name) =>
    (
      await q(
        "insert into teams(team_id,team_name,team_size,domain_id,problem_statement_id) values($1,$2,4,'aiml','UDB27-AIML-001') returning id",
        ["UDB27-T-" + n, name],
      )
    )[0].id;
  // A whole team at once: the given student is number 2.
  const MEMBERS = `insert into team_members(team_id,member_number,full_name,year_of_study,branch,registration_number,email,college_type,whatsapp_mobile_number,alternate_mobile_number)
    select $1::uuid,n,'Student','2nd Year','IT',
      case when n=2 then $2::text else left($1::text,8)||n end,
      case when n=2 then $3::text else n||'.'||$1::text||'@x.co' end,
      'SRKR',case when n=1 then '9876543210' end,case when n=1 then '9876543210' end
    from generate_series(1,4) n returning id,member_number`;
  const add = async (...values) =>
    (await q(MEMBERS, values)).find((m) => m.member_number === 2);
  // ---- teams that already clash, from before this rule
  const a = await team(6001, "Old Name"),
    b = await team(6002, "old  name");
  await add(a, "R100", "one@x.co");
  const old = await add(b, "r-100", "ONE@x.co");
  const snap = async () =>
    JSON.stringify([
      await q("select * from teams order by id"),
      await q("select * from team_members order by id"),
      await q("select * from payments order by id"),
    ]);
  const shape = async () =>
    JSON.stringify([
      await q(
        "select indexdef from pg_indexes where schemaname='public' order by 1",
      ),
      await q(
        "select tgrelid::regclass::text t,tgname from pg_trigger where not tgisinternal order by 1,2",
      ),
      await q(
        "select oid::regprocedure::text p,proacl::text from pg_proc where pronamespace='public'::regnamespace order by 1",
      ),
      await q(
        "select tablename,policyname,qual from pg_policies where schemaname='public' order by 1,2",
      ),
      await q(
        "select relname,relrowsecurity from pg_class where relnamespace='public'::regnamespace and relkind='r' order by 1",
      ),
    ]);
  const data = await snap(),
    shape0 = await shape();
  await q(sql(last));
  ok("applies although old teams clash", true);
  ok("not one stored row changed", (await snap()) === data);
  const shape1 = await shape();
  await q(sql(last));
  ok(
    "running it twice changes nothing more",
    (await snap()) === data && (await shape()) === shape1,
  );
  const [p0, p1] = [shape0, shape1].map((x) => JSON.parse(x));
  ok(
    "access rules and row level security unchanged",
    JSON.stringify(p0.slice(3)) === JSON.stringify(p1.slice(3)),
  );
  const open = await q(
    "select oid::regprocedure::text p from pg_proc where pronamespace='public'::regnamespace and proname in ('team_name_key','student_key','student_email_key','student_conflict','registration_conflicts','check_team_name_once','check_student_once') and (has_function_privilege('anon',oid,'execute') or has_function_privilege('authenticated',oid,'execute'))",
  );
  ok("the new functions are for the server only", !open.length, open);

  // ---- old teams stay usable, new clashes are refused
  await q("update teams set domain_id='web' where id=$1", [b]);
  await q("update team_members set full_name='Renamed' where id=$1", [old.id]);
  await q("update teams set team_name='OLD NAME' where id=$1", [b]);
  ok("clashing old teams can still be edited", true);
  const INSERT =
    "insert into teams(team_id,team_name,team_size,domain_id,problem_statement_id) values('UDB27-T-6009','OLD name',4,'aiml','UDB27-AIML-001')";
  ok("new team, old name", /TEAM_NAME_TAKEN/.test(await fails(INSERT)));
  const c = await team(6003, "New Name");
  ok(
    "renaming to a used name",
    /TEAM_NAME_TAKEN/.test(
      await fails("update teams set team_name='Old Name' where id=$1", [c]),
    ),
  );
  ok(
    "same student in a new team",
    /STUDENT_ALREADY_REGISTERED/.test(
      await fails(MEMBERS, [c, "R/100", "new@x.co"]),
    ),
  );
  const m = await add(c, "R200", "two@x.co");
  ok(
    "changing a student to a registered one",
    /STUDENT_ALREADY_REGISTERED/.test(
      await fails("update team_members set email='one@x.co' where id=$1", [
        m.id,
      ]),
    ),
  );
  await q("update team_members set registration_number='R201' where id=$1", [
    m.id,
  ]);
  ok("correcting a number still works", true);
  await q("delete from teams where id=$1", [c]);
  const d = await team(6004, "new name");
  await add(d, "R201", "two@x.co");
  ok("a deleted team frees its name and students", true);

  // ---- undo
  const undo = sql(last)
    .split("[undo]")[1]
    .split("-- [/undo]")[0]
    .replace(/^--/gm, "");
  const now = await snap();
  await q(undo);
  ok(
    "undo restores the database exactly",
    (await shape()) === shape0 && (await snap()) === now,
  );
  await q(sql(last));
  ok("can be applied again after the undo", (await shape()) === shape1);
  await pg.end();
  await root.query("drop database migration_test_15");
  await root.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
