// Migration 0014 on a database that already holds data: nothing stored changes,
// everything new is off, repeating it is harmless and the documented undo works.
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
  await root.query("drop database if exists migration_test_14");
  await root.query("create database migration_test_14");
  const pg = new Pool({ ...base, database: "migration_test_14" }),
    q = async (s, a) => (await pg.query(s, a)).rows;
  await q(
    fs.readFileSync(path.join(__dirname, "../support/prelude.sql"), "utf8"),
  );
  const files = fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".sql"))
      .sort(),
    sql = (f) => fs.readFileSync(DIR + f, "utf8"),
    last = files.find((f) => f.startsWith("0014"));
  for (const f of files.filter((f) => f < "0014")) await q(sql(f));
  const team = async (n, state) => {
    const t = (
      await q(
        "insert into teams(team_id,team_name,team_size,domain_id,problem_statement_id,registration_status) values($1,'Team',4,'aiml','UDB27-AIML-001','confirmed') returning id",
        ["UDB27-T-" + n],
      )
    )[0].id;
    await q(
      "insert into payments(team_id,transaction_id,screenshot_path,amount,round,payment_status) values($1,$2,'s.png',200,1,$3)",
      [t, "40000000" + n, state],
    );
    return t;
  };
  const a = await team(5001, "approved"),
    b = await team(5002, "approved"),
    c = await team(5003, "under_review");
  await q(
    "insert into ppt_submissions(team_id,external_url,evaluation_status,score,recommended) values($1,'https://x.example','completed',80,true)",
    [a],
  );
  await q(
    "insert into ppt_submissions(team_id,file_path,file_name) values($1,'x/y.pdf','y.pdf')",
    [c],
  );
  await q("update homepage_feature set sample_ppt_visible=true");
  const tables = (
    await q(
      "select tablename t from pg_tables where schemaname='public' order by 1",
    )
  ).map((x) => x.t);
  const cols = {};
  for (const t of tables)
    cols[t] = (
      await q(
        "select quote_ident(column_name) c from information_schema.columns where table_schema='public' and table_name=$1 order by 1",
        [t],
      )
    )
      .map((x) => x.c)
      .join();
  const snap = async () => {
    const o = {};
    for (const t of tables)
      o[t] = (
        await q(
          `select count(*)||':'||coalesce(md5(string_agg(x::text,'|' order by x::text)),'') h from (select ${cols[t]} from public.${t}) x`,
        )
      )[0].h;
    return JSON.stringify(o);
  };
  const shape = async () =>
    JSON.stringify([
      await q(
        "select table_name,column_name,data_type,column_default,is_nullable from information_schema.columns where table_schema='public' order by 1,2",
      ),
      await q(
        "select tablename,policyname,roles::text,cmd,qual from pg_policies where schemaname='public' order by 1,2",
      ),
      await q(
        "select table_name,grantee,privilege_type from information_schema.role_table_grants where table_schema='public' order by 1,2,3",
      ),
      await q(
        "select conrelid::regclass::text t,conname,replace(pg_get_constraintdef(oid),' NOT VALID','') d from pg_constraint where connamespace='public'::regnamespace order by 1,2",
      ),
      await q(
        "select tgrelid::regclass::text t,tgname from pg_trigger where not tgisinternal order by 1,2",
      ),
      await q(
        "select proname,prosrc from pg_proc where pronamespace='public'::regnamespace order by 1,2",
      ),
      await q(
        "select indexname from pg_indexes where schemaname='public' order by 1",
      ),
    ]);
  const s0 = await snap(),
    h0 = await shape();
  await q(sql(last));
  ok("no existing value changed", (await snap()) === s0);
  const h1 = await shape();
  await q(sql(last));
  ok(
    "running it twice changes nothing more",
    (await shape()) === h1 && (await snap()) === s0,
  );
  let r = (await q("select * from homepage_feature"))[0];
  ok(
    "all off, no deadline, no folder",
    r.ppt_submission_visible === false &&
      r.ppt_submission_open === false &&
      r.ppt_resubmission_allowed === false &&
      r.ppt_submission_deadline === null &&
      r.ppt_drive_folder_id === null &&
      r.sample_ppt_visible === true,
    r,
  );
  ok(
    "row level security on the new table",
    (
      await q(
        "select relrowsecurity r from pg_class where relname='ppt_submission_versions'",
      )
    )[0].r === true,
  );
  r = await q(
    "select r, has_table_privilege(r,'ppt_submission_versions','insert,update,delete') w, has_function_privilege(r,'submit_team_ppt(text,text,text,bigint)','execute') f from unnest(array['anon','authenticated']) r",
  );
  ok(
    "browsers cannot write or submit",
    r.every((x) => !x.w && !x.f),
    r,
  );
  const send = (n, id) =>
    pg
      .query("select submit_team_ppt($1,$2,'a.pptx',9) v", ["UDB27-T-" + n, id])
      .then(
        (x) => x.rows[0].v,
        (e) => e.message,
      );
  ok(
    "hidden, then closed",
    (await send(5002, "d1")) === "PPT_HIDDEN" &&
      (await q("update homepage_feature set ppt_submission_visible=true"),
      await send(5002, "d1")) === "PPT_CLOSED",
  );
  await q(
    "update homepage_feature set ppt_submission_open=true, ppt_submission_deadline=now()-interval '1 second'",
  );
  ok("closed after the deadline", (await send(5002, "d1")) === "PPT_CLOSED");
  await q("update homepage_feature set ppt_submission_deadline=null");
  ok(
    "unpaid team refused",
    (await send(5003, "d1")) === "PAYMENT_NOT_APPROVED",
  );
  r = await Promise.all([1, 2, 3, 4, 5].map((i) => send(5002, "d" + i)));
  ok(
    "five at once: one wins",
    r.filter((x) => x === 1).length === 1 &&
      r.filter((x) => x === "PPT_ALREADY_SUBMITTED").length === 4,
    r,
  );
  await q("update homepage_feature set ppt_resubmission_allowed=true");
  ok(
    "an evaluated PPT is never replaced",
    (await send(5001, "d9")) === "PPT_IN_EVALUATION" &&
      (
        await q("select score::int s from ppt_submissions where team_id=$1", [
          a,
        ])
      )[0].s === 80,
  );
  await q("delete from ppt_submissions where team_id=$1", [b]);
  await q(
    "update homepage_feature set ppt_submission_visible=false,ppt_submission_open=false,ppt_resubmission_allowed=false",
  );
  await q(
    sql(last).split("-- [undo]")[1].split("-- [/undo]")[0].replace(/^--/gm, ""),
  );
  const h2 = await shape(),
    A = JSON.parse(h0),
    Z = JSON.parse(h2);
  ok(
    "undo restores the database exactly",
    h2 === h0,
    A.map((x, i) => [
      x.filter((y) => !JSON.stringify(Z[i]).includes(JSON.stringify(y))),
      Z[i].filter((y) => !JSON.stringify(x).includes(JSON.stringify(y))),
    ]),
  );
  await q(sql(last));
  ok("can be applied again after the undo", (await shape()) === h1);
  await pg.end();
  await root.query("drop database migration_test_14");
  await root.end();
})().catch((e) => {
  console.log("STOP", e);
  process.exit(1);
});
