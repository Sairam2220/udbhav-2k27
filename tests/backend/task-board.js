// Hackathon Task Board. Run after roles.
const {
  pg,
  q,
  AN,
  B,
  ok,
  fn,
  login,
  pdf,
  reg,
  today,
  summary,
} = require("./lib");
let k = (Date.now() + 5e7) % 1e8;

(async () => {
  let r;
  const A = await login("admin@test.local"),
    L = await login("lead@test.local");
  await q(
    "update lab_tech_leads set assigned_domains='{cyber,web}',is_active=true where email='lead@test.local'",
  );
  const ve = "tb" + k + "@test.local",
    o2 = "tl" + k + "@test.local";
  for (const e of [ve, o2])
    await q("insert into auth.users(email,password) values($1,'password1')", [
      e,
    ]);
  await q(
    "insert into payment_verifiers(user_id,email,full_name,is_active) select id,email,'V V',true from auth.users where email=$1",
    [ve],
  );
  await q(
    "insert into lab_tech_leads(user_id,email,full_name,assigned_domains) select id,email,'Other','{iot}' from auth.users where email=$1",
    [o2],
  );
  const V = await login(ve),
    L2 = await login(o2);
  let made = 0;
  const mk = async (d, ps, ok = true) => {
    const b = reg({ d, ps, name: `${d} team ${k} ${++made}` });
    const x = await fn("submit-registration", b);
    const t = (
      await q("select id,team_id,team_name from teams where team_id=$1", [
        x.j.teamId,
      ])
    )[0];
    if (ok) {
      const p = (
        await q("select id from payments where team_id=$1", [t.id])
      )[0];
      await fn(
        "admin-payment",
        {
          action: "approve",
          paymentId: p.id,
          receiptConfirmed: true,
          receivedAmount: 200,
          receivedOn: today,
        },
        A,
      );
    }
    return t;
  };
  const T1 = await mk("cyber", "UDB27-CYBER-001"),
    T2 = await mk("web", "UDB27-WEB-001"),
    T3 = await mk("iot", "UDB27-IOT-001"),
    U = await mk("cyber", "UDB27-CYBER-002", false);
  const lead = (b, t = L) => fn("coordinator-api", b, t),
    adm = (b, t = A) => fn("admin-api", b, t),
    pub = (a) => fn("public-content", { action: a });
  const rest = async (p, tok, o = {}) => {
    const x = await fetch(B + "/rest/v1/" + p, {
      ...o,
      headers: {
        authorization: "Bearer " + tok,
        apikey: AN,
        "content-type": "application/json",
        prefer: "return=representation",
      },
    });
    return { s: x.status, j: await x.json().catch(() => null) };
  };
  // hidden by default
  ok(
    "hidden by default",
    (await q("select task_board_visible v from homepage_feature"))[0].v ===
      false && (await pub("home_buttons")).j.taskBoard === false,
  );
  r = await lead({ action: "team_tasks_list" });
  const ids = r.j.teams.map((t) => t.id);
  ok(
    "team picker: own domains, confirmed only",
    ids.includes(T1.id) &&
      ids.includes(T2.id) &&
      !ids.includes(T3.id) &&
      !ids.includes(U.id) &&
      !/@|98765/.test(JSON.stringify(r.j.teams)),
    r.j.teams,
  );
  const mkT = (teamId, o = {}) =>
    lead({
      action: "team_task_save",
      teamId,
      title: "Login page",
      description: "Desc",
      workAssigned: "Build login",
      workCompleted: "",
      status: "not_started",
      priority: "high",
      internalRemarks: "SECRET-REMARK",
      ...o,
    });
  r = await mkT(T1.id);
  const a = r.j.task;
  ok(
    "lead creates a task",
    r.s === 200 &&
      a.team.team_id === T1.team_id &&
      a.created_by_email === "lead@test.local",
    r,
  );
  ok(
    "saved in the database",
    (await q("select * from team_tasks where id=$1", [a.id]))[0]
      ?.internal_remarks === "SECRET-REMARK",
  );
  const b = (await mkT(T2.id, { title: "API", status: "in_progress" })).j.task,
    b2 = (await mkT(T1.id, { title: "Second" })).j.task;
  ok("several tasks and teams", !!b && !!b2);
  ok(
    "no approval state anywhere",
    !/approv|pending|review|publish/i.test(JSON.stringify(a)),
  );
  // validation and permissions
  for (const [n, o, s] of [
    ["no title", { title: " " }, 422],
    ["bad status", { status: "approved" }, 422],
    ["bad priority", { priority: "x" }, 422],
    ["too long", { workAssigned: "x".repeat(2001) }, 422],
  ])
    ok("refused: " + n, (await mkT(T1.id, o)).s === s);
  ok("other domain refused", (await mkT(T3.id)).s === 404);
  ok("unconfirmed team refused", (await mkT(U.id)).s === 409);
  for (const act of ["team_task_save", "team_task_delete", "team_task_history"])
    ok(
      "other lead refused: " + act,
      (await lead({ action: act, id: a.id, title: "hack" }, L2)).s === 404,
    );
  ok(
    "other lead list is empty",
    (await lead({ action: "team_tasks_list" }, L2)).j.tasks.length === 0,
  );
  for (const [n, t] of [
    ["anonymous", null],
    ["verifier", V],
  ])
    for (const f of ["coordinator-api", "admin-api"])
      for (const act of [
        "team_tasks_list",
        "team_task_save",
        "team_task_delete",
      ])
        ok(
          `${n} refused: ${f} ${act}`,
          [401, 403].includes(
            (await fn(f, { action: act, id: a.id, title: "hack" }, t)).s,
          ),
        );
  for (const [n, t] of [
    ["anonymous", null],
    ["lead", L],
    ["verifier", V],
  ])
    ok(
      n + " cannot change visibility",
      [401, 403].includes(
        (
          await adm(
            {
              action: "home_button_visibility",
              button: "taskBoard",
              visible: true,
            },
            t,
          )
        ).s,
      ),
    );
  ok(
    "lead API has no visibility action",
    (
      await lead({
        action: "home_button_visibility",
        button: "taskBoard",
        visible: true,
      })
    ).s === 400,
  );
  for (const act of [
    "team_task_save",
    "team_task_create",
    "home_button_visibility",
  ])
    ok(
      "public API cannot " + act,
      (
        await fn("public-content", {
          action: act,
          id: a.id,
          title: "x",
          visible: true,
        })
      ).s === 400,
    );
  for (const [n, t] of [
    ["anonymous", AN],
    ["lead", L],
    ["verifier", V],
  ]) {
    r = await rest("team_tasks?select=*", t);
    ok(
      "RLS: " + n + " cannot read team_tasks",
      !Array.isArray(r.j) || !r.j.length,
      r,
    );
  }
  r = await rest("team_tasks?select=id", A);
  ok("RLS: admin can read", r.j.length >= 3, r);
  for (const [n, t] of [
    ["anonymous", AN],
    ["lead", L],
    ["admin", A],
    ["verifier", V],
  ]) {
    for (const [m, p, bd] of [
      ["POST", "team_tasks", { team_ref: T1.id, title: "hack" }],
      ["PATCH", "team_tasks?id=eq." + a.id, { title: "hack" }],
      ["DELETE", "team_tasks?id=eq." + a.id],
      ["PATCH", "homepage_feature?id=eq.1", { task_board_visible: true }],
    ])
      ok(
        `RLS: ${n} browser cannot ${m} ${p.split("?")[0]}`,
        (await rest(p, t, { method: m, body: bd && JSON.stringify(bd) })).s >=
          400,
      );
  }
  ok(
    "nothing changed by those attempts",
    (await q("select title t from team_tasks where id=$1", [a.id]))[0].t ===
      "Login page",
  );
  // blocked while hidden
  r = await pub("task_board");
  ok(
    "public API blocked while hidden, no data",
    r.s === 403 && !JSON.stringify(r.j).includes("Login page") && !r.j.tasks,
    r,
  );
  ok(
    "admin monitors while hidden",
    (await adm({ action: "team_tasks_list" })).j.tasks.some(
      (t) => t.id === a.id && t.created_by_email,
    ),
  );
  // show
  ok(
    "visible must be a boolean",
    (
      await adm({
        action: "home_button_visibility",
        button: "taskBoard",
        visible: "true",
      })
    ).s === 422,
  );
  r = await adm({
    action: "home_button_visibility",
    button: "taskBoard",
    visible: true,
  });
  ok(
    "admin shows the board",
    r.j.taskBoard === true && (await pub("home_buttons")).j.taskBoard === true,
  );
  r = await pub("task_board");
  ok(
    "public sees all tasks at once, no approval",
    [a, b, b2].every((t) => r.j.tasks.some((x) => x.id === t.id)),
    r,
  );
  const js = JSON.stringify(r.j);
  ok(
    "public: only the intended fields",
    Object.keys(r.j.tasks[0]).sort().join() ===
      "description,domainId,id,priority,status,teamId,teamName,title,updatedAt,workAssigned,workCompleted" &&
      !/SECRET|@|remark|created_by|98765/i.test(js),
    Object.keys(r.j.tasks[0]),
  );
  r = await lead({
    action: "team_task_save",
    id: a.id,
    workCompleted: "Form done",
    status: "in_progress",
  });
  ok(
    "progress update keeps the other fields",
    r.j.task.work_completed === "Form done" &&
      r.j.task.description === "Desc" &&
      r.j.task.internal_remarks === "SECRET-REMARK",
    r,
  );
  r = await pub("task_board");
  ok(
    "public shows the update, latest first",
    r.j.tasks[0].id === a.id &&
      r.j.tasks[0].workCompleted === "Form done" &&
      r.j.tasks[0].status === "in_progress",
    r.j.tasks[0],
  );
  await lead({ action: "team_task_save", id: a.id, status: "completed" });
  ok(
    "public shows the new status",
    (await pub("task_board")).j.tasks.find((t) => t.id === a.id).status ===
      "completed",
  );
  // admin edit, delete, history
  r = await adm({
    action: "team_task_save",
    id: a.id,
    title: "Login page (edited)",
  });
  ok(
    "admin edits",
    r.j.task.updated_by_email === "admin@test.local" &&
      r.j.task.created_by_email === "lead@test.local",
    r,
  );
  ok(
    "admin does not add tasks",
    (await adm({ action: "team_task_save", teamId: T1.id, title: "New one" }))
      .s === 403,
  );
  await lead({
    action: "team_task_save",
    id: a.id,
    internalRemarks: "SECRET-2",
  });
  r = await lead({ action: "team_task_history", id: a.id });
  ok(
    "history: who and what, no remarks",
    r.j.entries.length === 5 &&
      r.j.entries.at(-1).action === "team_task_created" &&
      r.j.entries.some(
        (e) =>
          e.actor_role === "admin" && e.previous_value.title === "Login page",
      ) &&
      !JSON.stringify(r.j).includes("SECRET"),
    r,
  );
  const n1 = r.j.entries.length;
  await lead({ action: "team_task_save", id: a.id, status: "completed" });
  ok(
    "saving nothing new adds no history",
    (await lead({ action: "team_task_history", id: a.id })).j.entries.length ===
      n1,
  );
  r = await lead({ action: "team_task_delete", id: b2.id });
  ok(
    "lead deletes; gone from public",
    r.s === 200 &&
      !(await pub("task_board")).j.tasks.some((t) => t.id === b2.id),
  );
  ok(
    "second delete → 404",
    (await lead({ action: "team_task_delete", id: b2.id })).s === 404,
  );
  ok(
    "delete is in the audit log",
    (
      await q(
        "select 1 from audit_log where action='team_task_deleted' and entity_id=$1",
        [b2.id],
      )
    ).length === 1,
  );
  // hide again
  const before = (
    await q("select count(*)::int n,max(updated_at) u from team_tasks")
  )[0];
  await adm({
    action: "home_button_visibility",
    button: "taskBoard",
    visible: false,
  });
  r = await pub("task_board");
  ok(
    "hidden again: blocked",
    r.s === 403 && (await pub("home_buttons")).j.taskBoard === false,
  );
  const after = (
    await q("select count(*)::int n,max(updated_at) u from team_tasks")
  )[0];
  ok(
    "hiding changes no task",
    JSON.stringify(before) === JSON.stringify(after),
    [before, after],
  );
  ok(
    "lead works while hidden",
    (await lead({ action: "team_task_save", id: b.id, status: "blocked" }))
      .s === 200,
  );
  ok(
    "visibility changes are audited",
    (
      await q(
        "select 1 from audit_log where action='task_board_visibility_changed'",
      )
    ).length === 2,
  );
  await adm({ action: "feature_set", feature: "none", fallbackToOther: true });
  await adm({
    action: "home_button_visibility",
    button: "taskBoard",
    visible: true,
  });
  await adm({ action: "feature_set", feature: "tasks", fallbackToOther: true });
  ok(
    "the older homepage setting and this one are independent",
    (await pub("home_buttons")).j.taskBoard === true,
  );
  await adm({
    action: "home_button_visibility",
    button: "taskBoard",
    visible: false,
  });
  // Sample PPT switch
  const hb = async () => {
    const j = (await pub("home_buttons")).j;
    return [j.samplePpt, j.taskBoard].join();
  };
  const set = (button, visible, t = A) =>
    adm({ action: "home_button_visibility", button, visible }, t);
  ok("Sample PPT hidden by default", (await hb()) === "false,false");
  await set("samplePpt", true);
  ok("only Sample PPT on", (await hb()) === "true,false");
  await set("taskBoard", true);
  ok("both on", (await hb()) === "true,true");
  await set("samplePpt", false);
  ok("only board on", (await hb()) === "false,true");
  await set("taskBoard", false);
  ok("both off", (await hb()) === "false,false");
  for (const [n, t] of [
    ["anonymous", null],
    ["lead", L],
    ["verifier", V],
  ])
    ok(
      n + " cannot switch Sample PPT",
      [401, 403].includes((await set("samplePpt", true, t)).s),
    );
  ok(
    "unknown button refused",
    (await set("x", true)).s === 422 &&
      (await set("constructor", true)).s === 422,
  );
  ok(
    "RLS: browser cannot switch it",
    (
      await rest("homepage_feature?id=eq.1", A, {
        method: "PATCH",
        body: JSON.stringify({ sample_ppt_visible: true }),
      })
    ).s >= 400,
  );
  const pid = (
    await q(
      "insert into sample_ppt(title,file_name,file_path,file_mime,file_size,status) values('Sample deck','s.pptx','x/s.pptx','application/pdf',10,'published') returning id",
    )
  )[0].id;
  await adm({
    action: "feature_set",
    feature: "sample_ppt",
    fallbackToOther: false,
  });
  ok(
    "left edge tab respects the switch",
    (await pub("feature")).j.resolved === "none" &&
      (await adm({ action: "feature_get" })).j.resolved === "none",
  );
  await set("samplePpt", true);
  ok(
    "left edge tab when on",
    (await pub("feature")).j.resolved === "sample_ppt" &&
      (await adm({ action: "feature_get" })).j.resolved === "sample_ppt",
  );
  await q("delete from sample_ppt where id=$1", [pid]);
  await adm({ action: "feature_set", feature: "none", fallbackToOther: true });
  ok(
    "Sample PPT switch is audited",
    (
      await q(
        "select 1 from audit_log where action='sample_ppt_visibility_changed'",
      )
    ).length === 3,
  );
  // fail safe
  await q(
    "alter table homepage_feature rename column task_board_visible to x_hidden",
  );
  await q("notify pgrst,'reload schema'");
  await new Promise((z) => setTimeout(z, 900));
  ok("unreadable → Sample PPT hidden too", (await hb()) === "false,false");
  ok(
    "setting unreadable → hidden",
    (await pub("home_buttons")).j?.taskBoard === false &&
      (await pub("task_board")).s === 403,
  );
  await q(
    "alter table homepage_feature rename column x_hidden to task_board_visible",
  );
  await q("notify pgrst,'reload schema'");
  console.log(summary());
  await pg.end();
})().catch((e) => {
  console.error("CRASH", e);
  process.exit(1);
});
