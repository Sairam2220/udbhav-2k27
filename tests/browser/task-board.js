// Task Board for admins, leads and the public page.
const { chromium } = require("playwright");
const S = process.env.WORK;
let bad = 0;
const ok = (n, c, x) => {
  if (!c) bad++;
  console.log(
    (c ? "PASS " : "FAIL ") +
      n +
      (c ? "" : " -> " + JSON.stringify(x)?.slice(0, 600)),
  );
};
const U = "http://localhost:5174";
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const open = async (w = 1360, h = 900) => {
    const c = await b.newContext({ viewport: { width: w, height: h } });
    const p = await c.newPage();
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => errs.push("PE " + e));
    p.on(
      "console",
      (m) =>
        m.type() === "error" &&
        !/ERR_FAILED|403/.test(m.text()) &&
        errs.push(m.text()),
    );
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    return p;
  };
  const shot = (p, n, o = {}) =>
    p.screenshot({ path: S + "/shots/" + n + ".png", ...o });
  const nav = async (p, n) => {
    await p.locator("nav").getByRole("button", { name: n }).first().click();
    await p.waitForTimeout(900);
  };
  const body = (p) => p.locator("body").innerText();
  const l = await open(),
    a = await open(),
    v = await open();
  try {
    await v.goto(U + "/home");
    await v.waitForTimeout(1500);
    ok(
      "home: board hidden by default",
      (await v.getByText("Hackathon Task Board").count()) === 0 &&
        (await v
          .locator("main")
          .getByRole("link", { name: "Sample PPT" })
          .count()) === 0,
    );
    await v.goto(U + "/task-board");
    await v.getByText("The task board is not available").waitFor();
    ok("direct URL blocked", !/Login/.test(await body(v)));
    await shot(v, "b-closed");
    await l.goto(U + "/task_adder/login");
    await l.fill("input[type=email]", "lead@test.local");
    await l.fill("input[type=password]", "password1");
    await l.click("button[type=submit]");
    await l.waitForURL(/task_adder$/);
    await nav(l, "Hackathon Task Board");
    const before = +(await body(l)).match(/Total Team Tasks\s+(\d+)/)[1];
    await l.getByRole("button", { name: "Add New Task" }).click();
    const d = l.getByRole("dialog").first();
    await d.getByRole("button", { name: "Save task" }).click();
    ok(
      "team is required",
      /Choose a team from the list/.test(await d.innerText()),
    );
    const opts = await d
      .locator("#task-teams option")
      .evaluateAll((o) => o.map((x) => x.value));
    ok("team list", opts.length >= 2, opts);
    await d.locator("#task-team").fill(opts[0]);
    ok(
      "ID, name and domain fill in",
      (await d.innerText()).includes("Cyber"),
      await d.innerText(),
    );
    const fill = async (t, as, done, st, pr) => {
      await d.locator("#task-title").fill(t);
      await d
        .locator("#task-description")
        .fill("A short public description of the work this team is doing.");
      await d.locator("#task-assigned").fill(as);
      await d.locator("#task-completed").fill(done);
      await d.locator("#task-status").selectOption(st);
      await d.locator("#task-priority").selectOption(pr);
      await d.locator("#task-remarks").fill("PRIVATE-NOTE");
    };
    await fill(
      "Threat detection dashboard",
      "Build the alert list, the severity filter and the login page",
      "Alert list works with live data",
      "in_progress",
      "high",
    );
    await shot(l, "b-form");
    await d.getByRole("button", { name: "Save and add another" }).click();
    await d.getByText("Task added for").first().waitFor();
    await d.locator("#task-team").fill(opts[1]);
    await fill(
      "Phishing report form",
      "Create the form and store reports",
      "",
      "not_started",
      "medium",
    );
    await d.getByRole("button", { name: "Save and add another" }).click();
    await l.waitForTimeout(800);
    await d.locator("#task-team").fill(opts.at(-1));
    await fill(
      "Payment API checks",
      "Test every endpoint with bad input",
      "Waiting for the staging key from the mentor",
      "blocked",
      "urgent",
    );
    await d.getByRole("button", { name: "Save task" }).click();
    await l.getByText("Task added for").first().waitFor();
    await l.waitForTimeout(700);
    ok(
      "three tasks added",
      +(await body(l)).match(/Total Team Tasks\s+(\d+)/)[1] === before + 3,
    );
    await shot(l, "b-lead", { fullPage: true });
    ok(
      "lead has no visibility switch",
      (await l.getByRole("radio").count()) === 0,
    );
    await a.goto(U + "/admin/login");
    await a.fill("#admin-email", "admin@test.local");
    await a.fill("#admin-password", "password1");
    await a.click("button[type=submit]");
    await a.waitForURL(/\/admin$/);
    await nav(a, "Hackathon Task Board");
    await a.getByText("Threat detection dashboard").waitFor();
    ok(
      "admin sees tasks and who updated",
      (await body(a)).includes("by lead@test.local"),
    );
    ok(
      "admin has no Add button",
      (await a.getByRole("button", { name: "Add New Task" }).count()) === 0,
    );
    await a.getByRole("radio", { name: "Show on Home Page" }).first().click();
    await a.getByText("is now on the Home Page").first().waitFor();
    await a.waitForTimeout(600);
    await shot(a, "b-admin");
    await v.goto(U + "/home");
    const link = v.getByRole("link", { name: "Hackathon Task Board" });
    await link.waitFor();
    await link.scrollIntoViewIfNeeded();
    await v.waitForTimeout(900);
    await shot(v, "b-home");
    await link.click();
    await v.waitForURL(/task-board$/);
    await v.getByText("Threat detection dashboard").waitFor();
    const t = await v.locator("main").innerText();
    ok(
      "public board: all tasks, no private data",
      t.includes("Phishing report form") &&
        t.includes("Payment API checks") &&
        !/PRIVATE|SECRET|@/.test(t),
      t.match(/.{30}(PRIVATE|SECRET|@).{30}/),
    );
    await shot(v, "b-public", { fullPage: true });
    ok(
      "public page is read-only",
      (await v.locator("main button:visible").count()) === 0 ||
        !(await v.locator("main button").allInnerTexts()).some((x) =>
          /edit|delete|update/i.test(x),
        ),
    );
    const row = l.locator("li", { hasText: "Phishing report form" }).first();
    await row.getByRole("button", { name: /^Update Progress/ }).click();
    await row.getByLabel("Current status").selectOption("completed");
    await row.getByLabel(/Work completed/).fill("Form and storage finished");
    await shot(l, "b-progress");
    await row.getByRole("button", { name: "Save progress" }).click();
    await l.getByText("Progress updated").waitFor();
    await v.getByText("Form and storage finished").waitFor({ timeout: 24000 });
    ok("open public page updates by itself", true);
    ok(
      "latest update first",
      (await v.locator("main ul > li").first().innerText()).includes(
        "Phishing report form",
      ),
    );
    const n = () => v.locator("main .surface-card li").count();
    await v.getByLabel("Search by team name").fill(opts[0].split(" · ")[0]);
    ok(
      "search by Team ID",
      (await n()) >= 1 &&
        (await v.locator("main .surface-card li").allInnerTexts()).every((x) =>
          x.includes(opts[0].split(" · ")[0]),
        ),
    );
    await v.getByLabel("Search by team name").fill("");
    await v.getByLabel("Status").selectOption("blocked");
    ok(
      "status filter",
      (await v.locator("main .surface-card li").allInnerTexts()).every((x) =>
        /Blocked/.test(x),
      ),
    );
    await v.getByLabel("Status").selectOption("");
    await v.getByLabel("Domain").selectOption({ index: 1 });
    ok("domain filter", (await n()) >= 1);
    await v.getByLabel("Search by team name").fill("zzzz");
    ok("no match text", /No tasks match/.test(await body(v)));
    await l.selectOption("#board-priority", "urgent");
    ok("lead priority filter", (await l.locator("main li").count()) === 1);
    await l.selectOption("#board-priority", "");
    await l
      .locator("li", { hasText: "Threat detection dashboard" })
      .first()
      .getByRole("button", { name: /^Edit/ })
      .click();
    await l.locator("#task-title").fill("Threat dashboard v2");
    await l.getByRole("button", { name: "Save task" }).click();
    await l.getByText("Task updated for").waitFor();
    ok("edit", true);
    await l
      .locator("li", { hasText: "Threat dashboard v2" })
      .first()
      .getByRole("button", { name: /^View Details/ })
      .click();
    await l.getByText("Team task updated").waitFor();
    ok(
      "details with activity",
      /PRIVATE-NOTE/.test(await l.getByRole("dialog").innerText()) &&
        /Team task created/.test(await body(l)),
    );
    await l.waitForTimeout(700);
    await shot(l, "b-details");
    await l.keyboard.press("Escape");
    await l
      .locator("li", { hasText: "Payment API checks" })
      .first()
      .getByRole("button", { name: /^Delete/ })
      .click();
    await l.getByRole("button", { name: "Delete task" }).click();
    await l.getByText("Task deleted").waitFor();
    await v.reload();
    await v.getByText("Threat dashboard v2").waitFor();
    ok(
      "deleted task leaves the public board",
      !(await body(v)).includes("Payment API checks"),
    );
    const mb = async (w) => {
      const p = await open(w, w > 500 ? 1100 : 844);
      await p.goto(U + "/task-board");
      await p.getByText("Threat dashboard v2").waitFor();
      const o = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      ok("public layout " + w, o <= 0, o);
      await shot(p, "b-m" + w);
      await p.goto(U + "/home");
      await p.getByRole("link", { name: "Hackathon Task Board" }).waitFor();
      ok(
        "home layout " + w,
        (await p.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        )) <= 0,
      );
    };
    await mb(390);
    await mb(820);
    const mr = await open(1360, 900);
    await mr.goto(U + "/task-board");
    await mr.getByText("Threat dashboard v2").waitFor();
    await mr.waitForTimeout(900);
    await shot(mr, "b-lines");
    for (const [p, n] of [
      [l, "lead"],
      [a, "admin"],
    ])
      for (const w of [390, 820]) {
        await p.setViewportSize({ width: w, height: 900 });
        await p.waitForTimeout(300);
        ok(
          `${n} board layout ${w}`,
          (await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          )) <= 0,
        );
        await shot(p, `b-${n}${w}`);
      }
    await l.setViewportSize({ width: 1360, height: 900 });
    await a.setViewportSize({ width: 1360, height: 900 });
    await a.getByRole("radio", { name: "Hide from Home Page" }).click();
    await a.getByText("is now hidden from the Home Page").waitFor();
    await v
      .getByText("The task board is not available")
      .waitFor({ timeout: 24000 });
    ok(
      "open public page closes by itself",
      !(await body(v)).includes("Threat dashboard"),
    );
    await v.goto(U + "/home");
    await v.waitForTimeout(1500);
    ok(
      "home button gone",
      (await v.getByText("Hackathon Task Board").count()) === 0,
    );
    await a.reload();
    await a.waitForTimeout(1500);
    ok(
      "setting and tasks survive a reload",
      (await a
        .getByRole("radio", { name: "Hide from Home Page" })
        .getAttribute("aria-checked")) === "true" &&
        (await body(a)).includes("Threat dashboard v2"),
    );
  } catch (e) {
    bad++;
    console.log("STOP", String(e).slice(0, 500));
    for (const [p, n] of [
      [l, "l"],
      [a, "a"],
      [v, "v"],
    ])
      await shot(p, "fail-" + n);
  }
  console.log("errors", errs);
  console.log(bad ? "FAILED " + bad : "ALL PASS");
  await b.close();
})();
