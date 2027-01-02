// Every action of every staff function, and every table, for each kind of
// caller. The actions are read from the source, so a new one is covered too.
// Makes its own accounts and can run on its own.
const { pg, q, fs, AN, B, ok, fn, login, summary } = require("./lib");
const ROOT = process.env.ROOT + "/supabase/functions/";
const actions = (name) => [
  ...new Set(
    [
      ...fs
        .readFileSync(`${ROOT}${name}/index.ts`, "utf8")
        .matchAll(/(?:case |action === )"([a-z_0-9]+)"/g),
    ].map((m) => m[1]),
  ),
];
const ID = "00000000-0000-4000-8000-000000000000";
(async () => {
  const n = Date.now();
  const T = { visitor: undefined };
  for (const role of ["admin", "verifier", "paused", "lead", "stranger"]) {
    const email = `matrix-${role}-${n}@test.local`;
    const [{ id }] = await q(
      "insert into auth.users(email,password) values($1,'password1') returning id",
      [email],
    );
    if (role === "admin")
      await q("insert into admin_users(user_id,email) values($1,$2)", [
        id,
        email,
      ]);
    if (role === "verifier" || role === "paused")
      await q(
        "insert into payment_verifiers(user_id,email,full_name,is_active) values($1,$2,'Matrix',$3)",
        [id, email, role === "verifier"],
      );
    if (role === "lead")
      await q(
        "insert into lab_tech_leads(user_id,email,full_name,assigned_domains) values($1,$2,'Matrix','{iot}')",
        [id, email],
      );
    T[role] = await login(email);
    if (!T[role]) throw new Error("could not sign in as " + role);
  }
  const rows = async () => {
    const tables = await q(
      "select tablename t from pg_tables where schemaname='public' and tablename not in ('request_limits','audit_log') order by 1",
    );
    const out = [];
    for (const { t } of tables)
      out.push(
        (
          await q(
            `select '${t}'||count(*)||coalesce(md5(string_agg(x::text,'' order by x::text)),'') h from public.${t} x`,
          )
        )[0].h,
      );
    return out.join();
  };
  const before = await rows();

  // ---- functions: who may not call any action at all
  const OPEN = {
    "admin-api": ["admin"],
    "email-admin": ["admin"],
    "certificate-api": ["admin"],
    "admin-payment": ["admin", "verifier"],
    "coordinator-api": ["lead"],
  };
  for (const [name, allowed] of Object.entries(OPEN)) {
    const list = [...actions(name), "no_such_action"];
    for (const role of Object.keys(T).filter((r) => !allowed.includes(r))) {
      const wrong = [];
      for (const action of list) {
        const r = await fn(
          name,
          { action, id: ID, teamId: ID, paymentId: ID, userId: ID },
          T[role],
        );
        const want = role === "visitor" ? 401 : 403;
        if (r.s !== want || Object.keys(r.j ?? {}).join() !== "error")
          wrong.push([action, r.s]);
      }
      ok(
        `${role}: all ${list.length} actions of ${name} refused`,
        list.length > 3 && !wrong.length,
        wrong,
      );
    }
  }

  // ---- a search cannot change or break the filter it is put in
  const broken = [];
  for (const [name, action] of [
    ["admin-api", "audit_list"],
    ["email-admin", "list"],
    ["admin-payment", "email_history"],
  ])
    for (const search of [
      "a)",
      "(",
      "a,status.eq.sent",
      '"',
      "\\",
      "%",
      "';--",
    ]) {
      const r = await fn(name, { action, search }, T.admin);
      if (r.s !== 200) broken.push([name, search, r.s]);
    }
  ok("search text cannot break a filter", !broken.length, broken);

  // ---- tables: read and write directly, without the functions
  const tables = (
    await q(
      "select table_name t from information_schema.tables where table_schema='public' order by 1",
    )
  ).map((x) => x.t);
  const rest = (path, method, token, body) =>
    fetch(B + "/rest/v1/" + path, {
      method,
      headers: {
        apikey: AN,
        authorization: "Bearer " + (token ?? AN),
        "content-type": "application/json",
        prefer: "return=representation",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  // Tables that show a caller their own rows.
  const own = {
    visitor: [],
    stranger: [],
    verifier: ["payment_verifiers"],
    paused: ["payment_verifiers"],
    lead: ["lab_tech_leads", "coordinators", "tasks", "task_history"],
  };
  for (const role of Object.keys(own)) {
    const seen = [];
    for (const t of tables) {
      const r = await rest(t + "?select=*&limit=50", "GET", T[role]);
      const j = r.status === 200 ? await r.json() : [];
      const others = j.filter(
        (x) => !own[role].includes(t) || (x.email && !x.email.includes(role)),
      );
      if (others.length) seen.push([t, others.length]);
    }
    ok(`${role}: reads only their own rows`, !seen.length, seen);
  }
  for (const role of ["visitor", "stranger", "verifier", "lead", "admin"]) {
    const wrote = [];
    for (const t of tables)
      for (const [method, path, body] of [
        ["POST", t, {}],
        [
          "PATCH",
          t + "?created_at=gt.1990-01-01",
          { created_at: "2020-01-01" },
        ],
        ["DELETE", t + "?created_at=gt.1990-01-01"],
      ]) {
        const r = await rest(path, method, T[role], body);
        const j = await r.json().catch(() => null);
        if (r.status < 400 && j?.length) wrote.push([method, t]);
      }
    ok(`${role}: cannot write to any table directly`, !wrote.length, wrote);
  }

  // ---- the database itself
  const callable = await q(
    `select p.proname f, r.rolname role from pg_proc p
     cross join (values ('anon'),('authenticated')) r(rolname)
     where p.pronamespace='public'::regnamespace and p.prorettype <> 'trigger'::regtype
       and has_function_privilege(r.rolname, p.oid, 'execute')
       -- pgcrypto's own functions, which work on their arguments only.
       and not exists (select 1 from pg_depend d where d.objid=p.oid and d.deptype='e')
     order by 1,2`,
  );
  ok(
    "functions open to browsers only answer about the caller",
    callable.every((c) =>
      ["is_admin", "is_lab_tech_lead", "lab_tech_lead_id_for_user"].includes(
        c.f,
      ),
    ),
    callable,
  );
  const off = await q(
    "select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity",
  );
  ok("row level security is on for every table", !off.length, off);
  const open = await q("select id from storage.buckets where public");
  ok("no storage bucket is public", !open.length, open);
  ok("all of this changed nothing", (await rows()) === before);
  console.log(summary());
  await pg.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
