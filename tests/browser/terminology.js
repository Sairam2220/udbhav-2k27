// Team Captain and Avengers: the old words "team leader" and "member" must not
// be readable anywhere, in the pages, the dashboards, the emails or downloads.
const fs = require("fs");
const { chromium } = require("playwright");
const { pg, q, ok, fn, login, summary } = require("../backend/lib");
const U = "http://localhost:5174";
const OLD = /\b(team leaders?|leaders?|members?)\b/i;
(async () => {
  const b = await chromium.launch();
  const open = async () => {
    const p = await (
      await b.newContext({ viewport: { width: 1366, height: 900 } })
    ).newPage();
    p.setDefaultTimeout(9000);
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    return p;
  };
  /** Everything a person can read or hear: text, labels, hints, titles. */
  const words = (p) =>
    p.evaluate(() =>
      [
        document.title,
        document.body.innerText,
        ...[...document.querySelectorAll("*")].flatMap((e) =>
          ["aria-label", "placeholder", "title", "alt"].map(
            (a) => e.getAttribute(a) ?? "",
          ),
        ),
        ...[...document.querySelectorAll("option")].map((o) => o.textContent),
      ].join("\n"),
    );
  const found = (text) =>
    text
      .split("\n")
      .filter((line) => OLD.test(line))
      .map((line) => line.trim().slice(0, 120));

  const v = await open();
  const bad = [];
  for (const at of [
    ...["/home", "/domains", "/domains/iot", "/first-year", "/important-dates"],
    ...["/register", "/round-2", "/round-2?find=utr", "/sample-ppt", "/tasks"],
    ...[
      "/task-board",
      "/ppt-submission",
      "/payment-status",
      "/correct-payment",
      "/nope",
    ],
    ...["/privacy-policy", "/admin/login", "/task_adder/login"],
    ...["/verifier/login", "/verifier/set-password"],
  ]) {
    await v.goto(U + at);
    await v.locator("h1").first().waitFor();
    await v.waitForTimeout(700);
    const lines = found(await words(v));
    if (lines.length) bad.push([at, lines]);
  }
  ok("public pages", !bad.length, bad);

  const dashboard = async (email, at, sections) => {
    const p = await open();
    await p.goto(U + at + "/login");
    await p.locator("input[type=email]").fill(email);
    await p.locator("input[type=password]").fill("password1");
    await p.click("button[type=submit]");
    await p.waitForURL((u) => u.pathname === at);
    const wrong = [];
    for (const s of sections) {
      await p.goto(U + at + "#" + s);
      await p.reload();
      await p.waitForTimeout(1500);
      // Names typed by test teams are data, not our wording.
      const lines = found(await words(p)).filter((l) => !/Member \d/.test(l));
      if (lines.length) wrong.push([s, lines]);
    }
    return { p, wrong };
  };
  const admin = await dashboard("admin@test.local", "/admin", [
    ...["overview", "registrations", "payments", "verifiers", "teams", "leads"],
    ...["taskboard", "evaluation", "submissions", "analytics", "operations"],
    ...["reports", "settings", "emails", "certificates", "ppt", "tasks"],
    ...["homepage", "whatsapp", "round2", "corrections", "privacy"],
  ]);
  ok("Admin Panel", !admin.wrong.length, admin.wrong);
  await admin.p.goto(U + "/admin#payments");
  await admin.p.reload();
  await admin.p.getByRole("button", { name: "Review" }).first().click();
  const drawer = admin.p.getByRole("dialog");
  await drawer.getByText("Team Captain").first().waitFor();
  ok(
    "payment review names the Team Captain",
    !found(await drawer.innerText()).some((l) => !/Member \d/.test(l)),
    found(await drawer.innerText()),
  );
  const lead = await dashboard("lead@test.local", "/task_adder", [
    ...["overview", "teams", "taskboard", "evaluation", "analytics", "tasks"],
  ]);
  ok("Lab Lead / Tech Lead dashboard", !lead.wrong.length, lead.wrong);

  // ---- emails and downloads, as the server makes them
  const A = await login("admin@test.local");
  const mails = [];
  for (const { id, round, status } of await q(
    "select distinct on (round,payment_status) id, round, payment_status status from payments where payment_status in ('approved','rejected','correction_requested')",
  )) {
    const r = await fn(
      "admin-payment",
      { action: "email_preview", paymentId: id },
      A,
    );
    const text = (r.j.email.subject + r.j.email.html)
      .replace(/<[^>]+>/g, "\n")
      .replace(/Member \d/g, "");
    mails.push([
      round,
      status,
      found(text),
      status !== "approved" || /₹\d+ \(₹(50|800) × \d Avengers\)/.test(text),
    ]);
  }
  ok(
    "payment emails, with the fee per Avenger",
    mails.length >= 3 && mails.every((m) => !m[2].length && m[3]),
    mails,
  );
  const code = fs.readFileSync(
    process.env.ROOT + "/supabase/functions/_shared/reports.ts",
    "utf8",
  );
  const types = [
    ...new Set(
      [...code.matchAll(/^\s+"([a-z]+(?:_[a-z]+)+)",$/gm)].map((m) => m[1]),
    ),
  ];
  const columns = [];
  for (const type of types) {
    const r = await fn("admin-api", { action: "report", type }, A);
    if (r.s === 200)
      columns.push([
        type,
        found((r.j.columns ?? r.j.headers ?? []).join("\n")),
      ]);
  }
  ok(
    "column names of the reports",
    columns.length > 5 && columns.every((c) => !c[1].length),
    [columns, types],
  );
  console.log(summary());
  await b.close();
  await pg.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
