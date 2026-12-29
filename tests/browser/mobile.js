// Dashboards on a phone. Needs the account made by verifier.js.
const { chromium } = require("playwright");
const S = process.env.WORK;
(async () => {
  const b = await chromium.launch();
  const login = async (u, sel, url, re) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await c.newPage();
    await p.goto("http://localhost:5174" + url);
    await p.locator("input[type=email]").fill(u);
    await p.locator("input[type=password]").fill("password1");
    await p.click("button[type=submit]");
    await p.waitForURL(re);
    return c;
  };
  const a = await login("admin@test.local", "", "/admin/login", /\/admin$/),
    l = await login("wizc@test.local", "", "/task_adder/login", /task_adder$/),
    v = await login(process.env.VE, "", "/verifier/login", /\/verifier$/);
  const job = async (c, n, url, s, w) => {
    const p = await c.newPage();
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    await p.setViewportSize({ width: w, height: 844 });
    await p.goto("http://localhost:5174" + url + "#" + s);
    await p.waitForTimeout(3000);
    const o = await p.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    console.log(o > 0 ? "FAIL" : "PASS", n, s, w, o);
    if (w === 390) await p.screenshot({ path: S + `/shots/m-${n}-${s}.png` });
    await p.close();
  };
  const jobs = [];
  for (const w of [390, 820]) {
    for (const s of [
      "overview",
      "registrations",
      "payments",
      "verifiers",
      "teams",
      "leads",
      "evaluation",
      "analytics",
      "operations",
      "audit",
      "reports",
      "settings",
      "emails",
      "certificates",
      "ppt",
      "submissions",
      "tasks",
      "homepage",
    ])
      jobs.push([a, "admin", "/admin", s, w]);
    for (const s of [
      "overview",
      "teams",
      "evaluation",
      "analytics",
      "operations",
      "tasks",
    ])
      jobs.push([l, "lead", "/task_adder", s, w]);
    for (const s of [
      "overview",
      "queue",
      "verified",
      "rejected",
      "emails",
      "activity",
    ])
      jobs.push([v, "ver", "/verifier", s, w]);
  }
  await Promise.all(
    [0, 1, 2, 3, 4].map(async () => {
      let j;
      while ((j = jobs.shift())) await job(...j);
    }),
  );
  const p = await a.newPage();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto("http://localhost:5174/admin#payments");
  await p.getByRole("tab", { name: /^Verified/ }).click();
  await p.getByRole("button", { name: "Details" }).first().click();
  await p.waitForTimeout(2000);
  await p.screenshot({ path: S + "/shots/m-review.png" });
  await b.close();
})().catch((e) => {
  console.log("STOP", String(e).slice(0, 300));
  process.exit(1);
});
