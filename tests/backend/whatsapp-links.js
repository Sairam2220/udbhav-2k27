// The two WhatsApp links: only an admin saves them, only real invite links are
// accepted, everyone reads them. Makes its own accounts and cleans up.
const fs = require("fs");
const { pg, q, AN, B, ok, fn, login, summary } = require("./lib");
const SQL = fs.readFileSync(
  process.env.ROOT + "/supabase/migrations/0018_whatsapp_group_links.sql",
  "utf8",
);
const one = "https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv",
  two = "https://chat.whatsapp.com/ZyXwVuTsRqPoNmLkJiHgFe";
const reset =
  "update homepage_feature set whatsapp_captains_url=null, whatsapp_avengers_url=null, whatsapp_links_saved_at=null";
(async () => {
  const n = Date.now();
  const make = async (role, sql) => {
    const email = `wa-${role}-${n}@test.local`;
    const [{ id }] = await q(
      "insert into auth.users(email,password) values($1,'password1') returning id",
      [email],
    );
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
      "insert into payment_verifiers(user_id,email,full_name) values($1,$2,'WA')",
    ),
    lead: await make(
      "lead",
      "insert into lab_tech_leads(user_id,email,full_name) values($1,$2,'WA')",
    ),
    "account without a role": await make("stranger"),
    visitor: null,
  };
  const read = async () =>
    (await fn("public-content", { action: "whatsapp_links" })).j;
  const save = (captains, avengers, token = A) =>
    fn(
      "admin-api",
      { action: "whatsapp_links_save", captains, avengers },
      token,
    );
  await q(reset);
  const settings = async () =>
    JSON.stringify(
      await q(
        "select selected_feature,sample_ppt_visible,task_board_visible,ppt_submission_visible,ppt_submission_open,ppt_submission_deadline from homepage_feature",
      ),
    );
  const before = await settings();

  let r = await read();
  ok(
    "never saved: the website is told so",
    r.ok && !r.savedAt && !r.captains && !r.avengers,
    r,
  );
  for (const [who, token] of Object.entries(others)) {
    r = await save(one, two, token);
    ok(who + " cannot save", r.s === (token ? 403 : 401), r);
  }
  ok("refusals saved nothing", !(await read()).savedAt);
  for (const [what, link] of [
    ["http", one.replace("https", "http")],
    ["another site", "https://evil.example/AbCdEfGhIjKlMnOp"],
    ["a look-alike", "https://chat.whatsapp.com.evil.example/AbCdEfGhIjKl"],
    ["a script", "javascript:alert(1)//chat.whatsapp.com/AbCdEfGhIjKl"],
    ["text after the link", one + '"><img src=x>'],
    ["no code", "https://chat.whatsapp.com/"],
    ["not a text", { link: one }],
  ]) {
    r = await save(link, two);
    ok(
      "refused: " + what,
      r.s === 422 && /Avengers Command Center/.test(r.j.error),
      r,
    );
  }
  ok("the same link twice is refused", (await save(one, one)).s === 422);

  r = await save(`  ${one}?mode=wwt `, two.replace(".com/", ".com/invite/"));
  ok(
    "admin saves; links are stored in their plain form",
    r.s === 200 && r.j.captains === one && r.j.avengers === two,
    r,
  );
  r = await read();
  ok(
    "visitors get them at once, and nothing else",
    r.captains === one &&
      r.avengers === two &&
      Object.keys(r).sort().join() === "avengers,captains,ok,savedAt",
    r,
  );
  r = await save("", two);
  ok(
    "an emptied field takes that link away",
    r.s === 200 && r.j.captains === null && r.j.avengers === two && r.j.savedAt,
    r,
  );
  ok("other settings are unchanged", (await settings()) === before);
  const log = await q(
    "select details::text d from audit_log where action='whatsapp_links_changed' order by created_at desc limit 2",
  );
  ok(
    "the audit log names the group, not the link",
    log.length === 2 &&
      /Avengers Command Center: link removed/.test(log[0].d) &&
      !log.some((x) => /whatsapp\.com/.test(x.d)),
    log,
  );

  // ---- directly, without the functions
  const direct = [];
  for (const token of [null, others.lead, A]) {
    const res = await fetch(B + "/rest/v1/homepage_feature?id=eq.1", {
      method: "PATCH",
      headers: {
        apikey: AN,
        authorization: "Bearer " + (token ?? AN),
        "content-type": "application/json",
      },
      body: JSON.stringify({ whatsapp_captains_url: one }),
    });
    direct.push(res.status);
  }
  const stored = await q(
    "update homepage_feature set whatsapp_captains_url='https://evil.example/x'",
  ).then(
    () => "stored",
    (e) => e.message,
  );
  ok(
    "no browser key changes them, and the database refuses other links",
    direct.every((s) => s >= 400) &&
      (await read()).captains === null &&
      /whatsapp_urls_check/.test(stored),
    [direct, stored],
  );

  // ---- migration
  await q(reset);
  await q(SQL);
  await q(SQL);
  await q(SQL.split("[undo]")[1].split("-- [/undo]")[0].replace(/^--/gm, ""));
  const buttons = await fn("public-content", { action: "home_buttons" });
  const gone = await fn("public-content", { action: "whatsapp_links" });
  await q(SQL);
  await q("notify pgrst, 'reload schema'");
  let back;
  for (let i = 0; i < 20 && !back?.ok; i++) {
    await new Promise((done) => setTimeout(done, 250));
    back = await read();
  }
  await q("delete from system_events where message like '%WhatsApp links%'");
  ok(
    "undone: the rest works; applied again: everything works",
    buttons.s === 200 &&
      gone.s === 500 &&
      back.ok &&
      (await settings()) === before,
    [buttons.s, gone.s, back],
  );
  console.log(summary());
  await pg.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
