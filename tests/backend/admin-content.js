// Admin: tasks for visitors, the Sample PPT and the export log, from the first
// save to the public page and the final delete. Run after task-board.
const { pg, q, AN, B, ok, fn, login, png, summary } = require("./lib");
(async () => {
  const A = await login("admin@test.local");
  const L = await login("lead@test.local");
  if (!A || !L) throw new Error("the admin or lead account is missing");
  const lead = await fn("coordinator-api", { action: "me" }, L);
  ok("signed in as a real lead", lead.s === 200, lead);
  const admin = (action, x = {}, t = A) => fn("admin-api", { action, ...x }, t);
  const pub = (action, x = {}) => fn("public-content", { action, ...x });
  const stored = async () => (await fetch(B + "/_files")).json();
  const has = async (path) => (await stored()).some((f) => f.endsWith(path));
  /** The signed link opens the uploaded file. */
  const opens = async (url) => {
    const r = await fetch(url, { headers: { apikey: AN } });
    return (
      r.status === 200 &&
      Buffer.from(await r.arrayBuffer()).toString("base64") === png
    );
  };

  // ---- tasks
  let r = await admin("task_create", { title: "" });
  ok("a task needs a title", r.s === 422, r);
  r = await admin("task_create", {
    title: "Bring your laptop",
    description: "First text",
    attachmentBase64: png,
    attachmentName: "list.png",
    attachmentMime: "image/png",
  });
  ok("task created", r.s === 200 && r.j.task.status === "approved", r);
  const { id, attachment_path } = r.j.task;
  const visible = async () =>
    (await pub("tasks")).j.tasks.find((t) => t.id === id);
  ok("visitors see it", (await visible())?.description === "First text");
  r = await admin("task_attachment_url", { id });
  ok("its file opens", r.s === 200 && (await opens(r.j.url)), r);
  r = await admin("task_update", {
    id,
    title: "Bring your charger",
    priority: "high",
  });
  ok("task edited", r.s === 200, r);
  const seen = await visible();
  ok(
    "visitors see the edit, other fields kept",
    seen?.title === "Bring your charger" &&
      seen.priority === "high" &&
      seen.description === "First text",
    seen,
  );
  r = await admin("task_review", { id, decision: "reject" });
  ok("a rejection needs a reason", r.s === 422, r);
  await admin("task_review", { id, decision: "reject", reason: "Not now" });
  ok("a rejected task is hidden", !(await visible()));
  await admin("task_review", { id, decision: "approve" });
  ok("an approved task is back", !!(await visible()));
  await admin("task_update", { id, endDate: "2020-01-01" });
  ok("a past task is hidden", !(await visible()));
  for (const action of ["task_update", "task_delete", "task_attachment_url"]) {
    r = await admin(action, { id, title: "x" }, L);
    ok("lead cannot " + action, r.s === 403, r);
  }
  r = await admin("task_delete", { id });
  ok(
    "task and its file deleted",
    r.s === 200 &&
      !(await q("select 1 from tasks where id=$1", [id])).length &&
      !(await has(attachment_path)),
    r,
  );

  // ---- Sample PPT
  const file = { fileName: "a.pptx", fileMime: "", fileBase64: png };
  r = await admin("ppt_upload", { ...file, title: "Bad", fileName: "a.exe" });
  ok("other file types refused", r.s === 422, r);
  r = await admin("ppt_upload", { ...file, title: "Format" });
  const ppt = r.j.item;
  ok("PPT uploaded as a draft", r.s === 200 && ppt.status === "draft", r);
  const [before] = await q(
    "select sample_ppt_visible v from homepage_feature where id=1",
  );
  const show = (visible) =>
    admin("home_button_visibility", { button: "samplePpt", visible });
  const publicPpt = async () => (await pub("ppt")).j.ppt?.id;
  await show(true);
  ok("a draft is not public", (await publicPpt()) !== ppt.id);
  await admin("ppt_update", { id: ppt.id, operation: "publish" });
  ok("a published PPT is public", (await publicPpt()) === ppt.id);
  r = await admin("ppt_update", {
    id: ppt.id,
    replaceFileBase64: png,
    replaceFileName: "b.pptx",
  });
  ok(
    "file replaced, still public, old file removed",
    r.s === 200 &&
      r.j.item.file_name === "b.pptx" &&
      (await publicPpt()) === ppt.id &&
      !(await has(ppt.file_path)),
    r,
  );
  r = await admin("ppt_list");
  ok(
    "the list shows it as public",
    r.j.items.find((i) => i.id === ppt.id)?.publiclyActive === true,
    r,
  );
  r = await admin("ppt_download_url", { id: ppt.id });
  ok("admin can download it", r.s === 200 && (await opens(r.j.url)), r);
  await show(false);
  r = await pub("ppt_download", { id: ppt.id });
  ok(
    "hidden: page and download closed",
    !(await publicPpt()) && r.s === 404,
    r,
  );
  await show(true);
  await admin("ppt_update", { id: ppt.id, operation: "deactivate" });
  ok("a deactivated PPT is not public", (await publicPpt()) !== ppt.id);
  r = await admin("ppt_delete", { id: ppt.id }, L);
  ok("lead cannot delete it", r.s === 403, r);
  r = await admin("ppt_delete", { id: ppt.id });
  ok(
    "PPT deleted",
    r.s === 200 &&
      !(await q("select 1 from sample_ppt where id=$1", [ppt.id])).length,
    r,
  );
  await show(before.v);

  // ---- export log
  r = await admin("export_logged", { name: "Audit test list", rows: 3 });
  ok(
    "exports are recorded",
    r.s === 200 &&
      (
        await q(
          "select 1 from audit_log where action='table_exported' and entity_id='Audit test list'",
        )
      ).length === 1,
    r,
  );
  console.log(summary());
  await pg.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
