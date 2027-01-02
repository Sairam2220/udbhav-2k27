// What a visitor meets on every page: the intro, links, the keyboard, a lost
// connection and hostile text. Run after backend/core.
const { chromium } = require("playwright");
const { pg, q, ok, fn, reg, summary } = require("../backend/lib");
const U = "http://localhost:5174";
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const open = async (options = {}) => {
    const c = await b.newContext({
      viewport: { width: 1366, height: 768 },
      ...options,
    });
    const p = await c.newPage();
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => errs.push("" + e));
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    return p;
  };
  // ENTER is shown only when the browser does not start the video by itself.
  const intro = async (p, path) => {
    await p.goto(U + path);
    await p.waitForURL(/\/intro\/index\.html$/);
    for (let i = 0; i < 60; i++) {
      if (await p.locator("#enter").isVisible())
        await p.locator("#enter").click();
      if (!(await p.locator("#cta").evaluate((e) => e.inert))) return true;
      await p.waitForTimeout(250);
    }
    return false;
  };

  // ---- intro
  let p = await open();
  ok("/ plays the intro and shows its button", await intro(p, "/"));
  await p.locator("#register").click();
  await p.waitForURL(/\/home$/);
  ok("the button opens Home", true);
  ok("/intro works too", await intro(p, "/intro"));
  await p.route(/\.mp4/, (r) => r.abort());
  ok(
    "a video that cannot load does not stop a visitor",
    await intro(p, "/intro/index.html"),
  );
  p = await open({ reducedMotion: "reduce" });
  ok("reduced motion reaches the button", await intro(p, "/"));

  // ---- another website cannot show ours inside its own page
  p = await open();
  const answer = await p.goto(U + "/admin/login");
  const headers = answer.headers();
  ok(
    "security headers are sent",
    headers["x-frame-options"] === "DENY" &&
      headers["content-security-policy"] === "frame-ancestors 'none'" &&
      headers["x-content-type-options"] === "nosniff" &&
      !!headers["referrer-policy"],
    headers,
  );
  // Port 5175 is another origin. The same frame does open once the two framing
  // headers are taken away, so it is they that stop it.
  const framed = async () => {
    await p.goto("http://localhost:5175/payment-status");
    await p.evaluate((src) => {
      const frame = document.createElement("iframe");
      frame.src = src;
      document.body.append(frame);
    }, U + "/admin/login");
    await p.waitForTimeout(1500);
    return (await p.frames()[1].locator("#admin-email").count()) === 1;
  };
  const withHeaders = await framed();
  await p.route(U + "/admin/login", async (r) => {
    const response = await r.fetch();
    const kept = { ...response.headers() };
    delete kept["x-frame-options"];
    delete kept["content-security-policy"];
    await r.fulfill({ response, headers: kept });
  });
  const without = await framed();
  ok(
    "the headers stop another site from framing the admin page",
    !withHeaders && without,
    { withHeaders, without },
  );

  // ---- every internal link of every public page
  p = await open();
  const queue = ["/home"],
    seen = new Set(queue),
    dead = [],
    broken = [];
  while (queue.length) {
    const at = queue.shift();
    await p.goto(U + at);
    await p.locator("h1").first().waitFor();
    if (/Not Found/.test(await p.locator("main").innerText())) dead.push(at);
    const page = await p.evaluate(() => ({
      links: [...document.querySelectorAll("a[href^='/']")].map((a) =>
        a.getAttribute("href").replace(/[?#].*/, ""),
      ),
      images: [...document.images]
        .filter((i) => i.complete && !i.naturalWidth && i.src)
        .map((i) => i.src),
    }));
    broken.push(...page.images);
    for (const link of page.links)
      if (link && !seen.has(link)) {
        seen.add(link);
        queue.push(link);
      }
  }
  const statements = [...seen].filter((l) => /UDB27-/.test(l));
  ok("no dead links", !dead.length, dead);
  ok("no broken pictures", !broken.length, broken);
  ok(
    "all 100 problem statements open",
    statements.length === 100,
    statements.length,
  );

  const sitemap = [
    ...require("fs")
      .readFileSync(process.env.ROOT + "/public/sitemap.xml", "utf8")
      .matchAll(/<loc>https:\/\/srkrcsi\.online([^<]+)/g),
  ].map((m) => m[1]);
  ok(
    "the sitemap names every problem statement and only pages that open",
    statements.every((l) => sitemap.includes(l)) &&
      sitemap.every(
        (l) => seen.has(l) || ["/sample-ppt", "/privacy-policy"].includes(l),
      ),
    sitemap.filter((l) => !seen.has(l)),
  );
  await p.goto(U + "/first-year");
  await p.getByText("UDB27-FY-020").waitFor();
  ok(
    "First-Year: one list, 001 to 020 in order",
    (await p.locator("main ul[aria-label$='problem statements']").count()) ===
      1 &&
      (await p
        .locator("main ul[aria-label$='problem statements'] li")
        .evaluateAll((l) =>
          l.every((x, i) =>
            x.innerText.startsWith(
              "UDB27-FY-" + String(i + 1).padStart(3, "0"),
            ),
          ),
        )) &&
      (await p.locator("main ul li a[href^='/first-year/']").count()) === 20,
  );
  await p.goto(U + "/domains/hma");
  await p.getByText("Domain Not Found").waitFor();
  await p.screenshot({ path: process.env.WORK + "/shots/hma.png" });
  await p.goto(U + "/first-year");
  await p.locator("h1").waitFor();
  await p.screenshot({
    path: process.env.WORK + "/shots/fy.png",
    fullPage: true,
  });

  // ---- one background everywhere
  const other = [];
  for (const at of [
    ...[
      "/home",
      "/domains",
      "/domains/aiml",
      "/first-year",
      "/important-dates",
    ],
    ...["/round-2", "/sample-ppt", "/tasks", "/task-board", "/ppt-submission"],
    ...["/payment-status", "/privacy-policy", "/correct-payment", "/nope"],
    "/admin/login",
    ...["/task_adder/login", "/verifier/login", "/verifier/set-password"],
  ]) {
    await p.goto(U + at);
    await p.locator("h1").first().waitFor();
    const art = await p.evaluate(() => {
      const layer = document.querySelector(".site-atmosphere"),
        box = layer?.getBoundingClientRect();
      return (
        box?.width >= innerWidth &&
        box?.height >= innerHeight &&
        /doom-citadel/.test(getComputedStyle(layer).backgroundImage) &&
        // Without its own layer the page colour would cover it.
        getComputedStyle(layer.parentElement).isolation === "isolate"
      );
    });
    if (!art) other.push(at);
  }
  ok("the same green smoke behind every page", !other.length, other);

  // ---- staff pages: a title and a main area each, links that look like links
  const titles = [];
  let noMain = 0;
  for (const at of [
    ...["/admin/login", "/task_adder/login", "/verifier/login"],
    "/verifier/set-password",
  ]) {
    await p.goto(U + at);
    await p.locator("h1").first().waitFor();
    titles.push(await p.title());
    if ((await p.locator("main h1").count()) !== 1) noMain++;
  }
  ok(
    "each staff page has its own title",
    new Set(titles).size === 4 &&
      titles.every((t) => t.endsWith("UDBHAV 2K27")),
    titles,
  );
  ok("staff sign-in pages have a main area", noMain === 0, noMain);

  // ---- only the settings the website uses are published
  const fs = require("fs"),
    path = require("path");
  const files = fs
    .readdirSync(path.join(process.env.WORK, "site", "assets"))
    .filter((f) => f.endsWith(".js"));
  const leaked = files.filter((f) =>
    fs
      .readFileSync(path.join(process.env.WORK, "site", "assets", f), "utf8")
      .includes("not-for-visitors"),
  );
  ok(
    "an unknown build setting never reaches visitors",
    files.length > 20 && !leaked.length,
    leaked,
  );

  // ---- the photo dots can be tapped
  await p.goto(U + "/home");
  const dots = await p
    .getByRole("tablist", { name: "Choose a moment" })
    .getByRole("tab")
    .evaluateAll((all) =>
      all.map((e) => {
        const r = e.getBoundingClientRect();
        return [r.left, r.right, r.width, r.height].map(Math.round);
      }),
    );
  ok(
    "photo dots are at least 24 px and do not overlap",
    dots.length > 3 &&
      dots.every(
        (d, i) => d[2] >= 24 && d[3] >= 24 && (!i || d[0] >= dots[i - 1][1]),
      ),
    dots,
  );

  // ---- keyboard in the photo viewer
  await p.goto(U + "/home");
  const card = p.locator("#home-gallery .gallery-card");
  await card.focus();
  await p.keyboard.press("Enter");
  await p.getByRole("dialog").waitFor();
  const inside = () =>
    p.evaluate(() => !!document.activeElement.closest("[role=dialog]"));
  let kept = await inside();
  for (let i = 0; i < 5; i++) {
    await p.keyboard.press(i < 4 ? "Tab" : "Shift+Tab");
    kept &&= await inside();
  }
  ok("photo viewer keeps the keyboard inside", kept);
  await p.keyboard.press("Escape");
  await p.getByRole("dialog").waitFor({ state: "detached" });
  ok(
    "closing it returns to the photograph",
    await card.evaluate((e) => e === document.activeElement),
  );

  // ---- no connection to the server
  await p.route(/functions\/v1/, (r) => r.abort());
  for (const at of [
    "/sample-ppt",
    "/tasks",
    "/task-board",
    "/ppt-submission",
  ]) {
    await p.goto(U + at);
    await p.waitForTimeout(1200);
    const text = await p.locator("main").innerText();
    ok(
      at + ": a lost connection is explained in plain words",
      /could not|cannot|not available|try again/i.test(text) &&
        !/Edge Function/.test(text),
      text.slice(0, 300),
    );
  }
  await p.unroute(/functions\/v1/);

  // ---- HTML typed by a visitor
  const html = "<img src=x onerror=window.hit=1>";
  const team = await fn("submit-registration", reg({ name: html }));
  await p.goto(U + "/payment-status");
  await p.locator("main input").first().fill(team.j.teamId);
  await p.getByRole("button", { name: "Check Status" }).click();
  await p.getByText(html).waitFor();
  ok("HTML in a team name is only text", !(await p.evaluate(() => window.hit)));
  await q("delete from teams where team_id=$1", [team.j.teamId]);
  ok("no script errors", !errs.length, errs);
  console.log(summary());
  await b.close();
  await pg.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
