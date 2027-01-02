// Migration 0020 (Team IDs from 1000, corrections) on a database that already has
// teams, drafts and what deleted teams left behind: no ID is ever used twice.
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
  await root.query("drop database if exists migration_test_20");
  await root.query("create database migration_test_20");
  const pg = new Pool({ ...base, database: "migration_test_20", max: 30 }),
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
    last = files.find((f) => f.startsWith("0020"));
  for (const f of files.filter((f) => f < "0020")) await q(sql(f));

  const team = async (id) =>
    (
      await q(
        "insert into teams(team_id,team_name,team_size,domain_id,problem_statement_id) values($1,$2,4,'aiml','UDB27-AIML-001') returning id",
        ["UDB27-T-" + id, "Team " + id],
      )
    )[0].id;
  const draft = (id, age, used = false) =>
    q(
      "insert into team_id_reservations(team_id,claim_token,team_name,team_size,expires_at,used_at) values($1,repeat('x',40)||$1,'Draft',4,now()+$2::interval,case when $3 then now() end)",
      ["UDB27-T-" + id, age, used],
    );
  const first = await team(1001);
  await team(1003);
  await draft(1001, "7 days", true);
  await draft(1002, "7 days", true); // its team was deleted
  await draft(1004, "7 days"); // a form that is being filled in now
  await draft(1005, "-1 day"); // an old form that was never sent
  await q("select setval('team_id_seq',1040)");
  const before = await q("select * from teams order by team_id");
  const drafts = await q("select * from team_id_reservations order by team_id");
  await q(sql(last));
  await q(sql(last));
  ok(
    "runs twice and changes no team and no draft",
    JSON.stringify(before) ===
      JSON.stringify(await q("select * from teams order by team_id")) &&
      JSON.stringify(drafts) ===
        JSON.stringify(
          await q("select * from team_id_reservations order by team_id"),
        ),
  );

  let n = 0;
  const token = () => String(++n).padStart(40, "t");
  const next = async () =>
    (
      await q("select reserve_team_id($1,'New',4::smallint,168) id", [token()])
    )[0].id.slice(8);
  const ids = [await next(), await next(), await next(), await next()];
  ok(
    "the next IDs are 1000, 1002, 1005, 1006: teams and open forms are skipped",
    ids.join() === "1000,1002,1005,1006",
    ids,
  );
  const many = await Promise.all(Array.from({ length: 25 }, next));
  ok(
    "25 at the same moment: 25 different IDs in a row",
    many
      .map(Number)
      .sort()
      .every((x, i) => x === 1007 + i),
    many,
  );
  await q("delete from teams where id=$1", [first]);
  await q("delete from team_id_reservations where team_id='UDB27-T-1001'");
  ok("the ID of a deleted team is not used again", (await next()) === "1032");
  await q(
    "update team_id_reservations set expires_at=now()-interval '1 minute' where team_id='UDB27-T-1010'",
  );
  ok("an abandoned form gives its ID back", (await next()) === "1010");

  // ---- registrations
  const member = (k, i) => ({
    memberNumber: i,
    fullName: "Student",
    yearOfStudy: "2nd Year",
    branch: "IT",
    registrationNumber: `R${k}-${i}`,
    email: `s${k}.${i}@x.co`,
    collegeType: "SRKR",
    ...(i === 1
      ? {
          whatsappMobileNumber: "9876543210",
          alternateMobileNumber: "9876543211",
        }
      : {}),
  });
  const register = (k, name, claim = null) =>
    q(
      "select team_code c from register_team($1,4::smallint,false,'aiml','UDB27-AIML-001',$2,$3,'s.png',200,$4)",
      [
        name,
        JSON.stringify([1, 2, 3, 4].map((i) => member(k, i))),
        "5000" + String(k).padStart(8, "0"),
        claim,
      ],
    );
  const [held] = await q(
    "select claim_token t from team_id_reservations where team_id='UDB27-T-1000'",
  );
  const [saved] = await register(1, "Alpha  Team", held.t);
  ok("a registration keeps the ID it was shown", saved.c === "UDB27-T-1000");
  ok(
    "the same form cannot be used for a second team",
    /TEAM_ID_RESERVATION_INVALID/.test(
      await fails(
        "select * from register_team('Other',4::smallint,false,'aiml','UDB27-AIML-001','[]','500099999999','s.png',200,$1)",
        [held.t],
      ),
    ),
  );
  const twelve = await Promise.allSettled(
    Array.from({ length: 12 }, (_, i) => register(10 + i, "Team no " + i)),
  );
  const codes = twelve.map((x) => x.value?.[0].c);
  ok(
    "12 registrations at the same moment: 12 different IDs in a row",
    codes.sort().every((c, i) => c === "UDB27-T-" + (1033 + i)),
    [codes, twelve.find((x) => x.reason)?.reason?.message],
  );
  const same = await Promise.allSettled([
    register(30, "alpha team"),
    register(31, " ALPHA TEAM "),
    register(32, "Beta"),
    register(33, "  beta "),
  ]);
  ok(
    "a team name is used once, whatever the capitals and spaces",
    same.filter((x) => x.status === "fulfilled").length === 1 &&
      same.every(
        (x) =>
          x.status === "fulfilled" || /TEAM_NAME_TAKEN/.test(x.reason.message),
      ),
    same.map((x) => x.reason?.message),
  );
  ok(
    "the database refuses a second team with the same ID",
    /teams_team_id_key/.test(
      await fails(
        "insert into teams(team_id,team_name,team_size,domain_id,problem_statement_id) values('UDB27-T-1000','Copy',4,'aiml','UDB27-AIML-001')",
      ),
    ),
  );
  ok(
    "a Team ID can never be changed",
    /TEAM_ID_FIXED/.test(
      await fails(
        "update teams set team_id='UDB27-T-9000' where team_id='UDB27-T-1000'",
      ),
    ),
  );

  // ---- decisions
  const user = async (email) =>
    (
      await q("insert into auth.users(email) values($1) returning id", [email])
    )[0].id;
  const admin = await user("a@x.co"),
    verifier = await user("v@x.co");
  await q("insert into admin_users(user_id,email) values($1,'a@x.co')", [
    admin,
  ]);
  await q(
    "insert into payment_verifiers(user_id,email,full_name) values($1,'v@x.co','Vera')",
    [verifier],
  );
  const [pay] = await q(
    "select p.id, p.team_id t from payments p join teams t on t.id=p.team_id where t.team_id='UDB27-T-1000'",
  );
  const decide = (what, who) =>
    fails("select * from decide_payment($1,$2,$3,'x','Blurred','Other')", [
      pay.id,
      what,
      who,
    ]);
  ok(
    "the database lets only an admin reject",
    /REJECT_ADMIN_ONLY/.test(await decide("rejected", verifier)),
  );
  ok(
    "a verifier can request a correction",
    (await decide("correction_requested", verifier)) === null,
  );
  const again = async () =>
    (
      await q(
        "select resubmit_payment($1,1::smallint,'600000000001','b.png') id",
        [pay.t],
      )
    )[0].id;
  ok("then the same payment row is sent again", (await again()) === pay.id);
  ok(
    "after a rejection it cannot be sent again",
    (await decide("rejected", admin)) === null && (await again()) === null,
  );

  // ---- settings and access
  await q("insert into homepage_feature(id) values(1) on conflict do nothing");
  const phones = (v) =>
    fails("update homepage_feature set correction_phones=$1 where id=1", [v]);
  ok(
    "only phone numbers can be stored",
    (await phones(["9876543210", "+919876543211"])) === null &&
      (await phones([])) === null &&
      !!(await phones(["call me"])) &&
      !!(await phones(["9876543210", null])),
  );
  const closed = [];
  for (const role of ["anon", "authenticated"])
    for (const s of [
      "select next_team_id()",
      "select reserve_team_id(repeat('x',40),'N',4::smallint,1)",
      "select * from team_id_ledger",
      "insert into team_id_ledger(team_id) values('UDB27-T-5000')",
    ]) {
      const c = await pg.connect();
      try {
        await c.query("set role " + role);
        await c.query(s);
        closed.push([role, s]);
      } catch (e) {
        if (!/permission denied/.test(e.message))
          closed.push([role, e.message]);
      } finally {
        await c.query("reset role");
        c.release();
      }
    }
  ok("visitors and browser sessions have no access", !closed.length, closed);

  const undo = sql(last)
    .split("-- [undo]")[1]
    .split("-- [/undo]")[0]
    .replace(/^--\s?/gm, "");
  const count = (await q("select count(*)::int n from teams"))[0].n;
  ok(
    "the undo lines work and keep every team",
    (await fails(undo)) === null &&
      (await q("select count(*)::int n from teams"))[0].n === count,
  );
  await pg.end();
  await root.end();
})().catch((e) => {
  console.log("CRASH " + e.stack);
  process.exit(1);
});
