// The Privacy Policy: anyone reads it, only an admin publishes it, every
// version is kept. Makes its own accounts and leaves the built-in text online.
const fs = require("fs");
const { pg, q, AN, B, ok, fn, login, summary } = require("./lib");
const SQL = fs.readFileSync(
  process.env.ROOT + "/supabase/migrations/0016_privacy_policy.sql",
  "utf8",
);
(async () => {
  const n = Date.now();
  const make = async (role, sql) => {
    const email = `policy-${role}-${n}@test.local`;
    const [{ id }] = await q(
      "insert into auth.users(email,password) values($1,'password1') returning id",
      [email],
    );
    if (sql) await q(sql, [id, email]);
    const token = await login(email);
    if (!token) throw new Error("could not sign in as " + role);
    return token;
  };
  const A = await make(
    "admin",
    "insert into admin_users(user_id,email) values($1,$2)",
  );
  const others = {
    verifier: await make(
      "verifier",
      "insert into payment_verifiers(user_id,email,full_name) values($1,$2,'Policy')",
    ),
    lead: await make(
      "lead",
      "insert into lab_tech_leads(user_id,email,full_name) values($1,$2,'Policy')",
    ),
    "account without a role": await make("stranger"),
    // null, because undefined would fall back to the admin below.
    visitor: null,
  };
  const read = async () =>
    (await fn("public-content", { action: "privacy_policy" })).j;
  const publish = (version, sections, token = A) =>
    fn(
      "admin-api",
      { action: "privacy_policy_publish", version, sections },
      token,
    );
  const text = (body) => [{ title: "Who we are", body }];
  const count = async () =>
    (await q("select count(*)::int n from privacy_policy_versions"))[0].n;
  await q("delete from privacy_policy_versions");

  let r = await read();
  ok(
    "nothing published: visitors get the built-in text",
    r.ok && r.version === 0 && r.sections === null,
    r,
  );
  for (const [who, token] of Object.entries(others)) {
    r = await publish(0, text("Changed by " + who), token);
    ok(who + " cannot publish", r.s === (token ? 403 : 401), r);
  }
  ok("refusals saved nothing", (await count()) === 0);

  r = await publish(0, text("First\r\n\r\n- Name: text\u0000"));
  ok("admin publishes", r.s === 200 && r.j.version === 1, r);
  r = await read();
  ok(
    "visitors read it, cleaned, without the editor's email",
    r.sections[0].body === "First\n\n- Name: text" &&
      !JSON.stringify(r).includes("@test.local"),
    r,
  );
  r = await publish(0, text("From an old page"));
  ok("an old page cannot overwrite it", r.s === 409, r);
  const html = "<script>window.hit=1</script>";
  const both = await Promise.all(
    Array.from({ length: 6 }, (_, i) => publish(1, text(html + i))),
  );
  ok(
    "six at once: one wins",
    both.filter((x) => x.s === 200).length === 1 &&
      both.filter((x) => x.s === 409).length === 5,
    both.map((x) => x.s),
  );
  for (const [what, sections] of [
    ["no sections", []],
    ["not a list", "text"],
    ["an empty heading", [{ title: " ", body: "x" }]],
    ["an empty text", [{ title: "x", body: " " }]],
    ["a wrong entry", [null]],
    ["a long text", text("x".repeat(5001))],
    ["41 sections", Array(41).fill({ title: "x", body: "x" })],
  ]) {
    r = await publish(2, sections);
    ok("refused: " + what, r.s === 422, r);
  }
  ok("every version is kept", (await count()) === 2);
  const log = await q(
    "select entity_id, actor_role from audit_log where action='privacy_policy_published' order by created_at desc limit 2",
  );
  ok(
    "publishing is in the audit log",
    log.length === 2 && log.every((x) => x.actor_role === "admin"),
    log,
  );

  // ---- directly, without the functions
  const rest = (method, token, body) =>
    fetch(B + "/rest/v1/privacy_policy_versions", {
      method,
      headers: {
        apikey: AN,
        authorization: "Bearer " + (token ?? AN),
        "content-type": "application/json",
      },
      body,
    }).then((x) => x.status);
  const row = JSON.stringify({
    version: 9,
    sections: text("x"),
    created_by_email: "x",
  });
  const direct = [];
  for (const token of [undefined, others.lead, A])
    direct.push(await rest("GET", token), await rest("POST", token, row));
  ok(
    "no browser key reads or writes the table",
    direct.every((s) => s >= 400),
    direct,
  );
  const [can] = await q(
    "select has_table_privilege('service_role','privacy_policy_versions','update') u, has_table_privilege('service_role','privacy_policy_versions','delete') d",
  );
  ok("not even the server can change a published version", !can.u && !can.d);

  // ---- migration
  const before = JSON.stringify(
    await q("select * from privacy_policy_versions"),
  );
  await q(SQL);
  ok(
    "running the migration again keeps the texts",
    JSON.stringify(await q("select * from privacy_policy_versions")) === before,
  );
  const undo = SQL.split("[undo]")[1].split("-- [/undo]")[0];
  await q(undo.replace(/^--/gm, ""));
  r = await fn("public-content", { action: "home_buttons" });
  const gone = await fn("public-content", { action: "privacy_policy" });
  ok(
    "without the table the rest still works and the page is told",
    r.s === 200 && gone.s === 500,
    [r.s, gone.s],
  );
  await q("delete from system_events where message like '%Privacy Policy%'");
  await q(SQL);
  await q("notify pgrst, 'reload schema'");
  let back;
  for (let i = 0; i < 20 && !back?.ok; i++) {
    await new Promise((done) => setTimeout(done, 250));
    back = await read();
  }
  await q("delete from system_events where message like '%Privacy Policy%'");
  ok("undone and applied again", back.ok && back.version === 0, back);
  console.log(summary());
  await pg.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
