// Public pages, links, dates, layout and sideways scroll.
const { chromium } = require("playwright");
const S = process.env.WORK;
let bad = 0;
const ok = (n, c, x) => {
  if (!c) bad++;
  console.log(
    (c ? "PASS " : "FAIL ") + n + (c ? "" : " -> " + JSON.stringify(x)),
  );
};
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1280, height: 900 } });
  pg.setDefaultTimeout(8000);
  const errs = [];
  let gen = 0;
  pg.on("pageerror", (e) => errs.push("PE " + e));
  pg.on(
    "console",
    (m) =>
      m.type() === "error" &&
      !/ERR_FAILED/.test(m.text()) &&
      errs.push(m.text()),
  );
  pg.on(
    "request",
    (r) => /generate-team-id/.test(r.url()) && r.method() === "POST" && gen++,
  );
  await pg.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  const k = Date.now() % 1e7;
  const tid = () => pg.getByTestId("team-id-value").innerText();
  try {
    const U = "http://localhost:5174";
    for (const [w, h] of [
      [1440, 900],
      [768, 1024],
      [390, 844],
      [360, 740],
    ]) {
      await pg.setViewportSize({ width: w, height: h });
      for (const p of [
        "/home",
        "/domains",
        "/domains/web",
        "/first-year",
        "/register",
        "/round-2",
        "/payment-status",
        "/sample-ppt",
        "/tasks",
        "/important-dates",
        "/nope",
      ]) {
        await pg.goto(U + p);
        await pg.locator("h1").first().waitFor();
        const o = await pg.evaluate(() => [
          document.documentElement.scrollWidth,
          innerWidth,
        ]);
        if (o[0] > o[1]) ok("no overflow " + p + " " + w, false, o);
      }
      await pg.goto(U + "/home");
      await pg.locator("h1").waitFor();
      const g = await pg.evaluate(() => {
        const p = document
          .querySelector(".countdown-panel")
          .getBoundingClientRect();
        return Math.abs(
          p.left + p.width / 2 - document.documentElement.clientWidth / 2,
        );
      });
      ok("countdown centred at " + w, g < 1, g);
      await pg.evaluate(() => window.scrollTo(0, 1800));
      await pg.locator("footer").scrollIntoViewIfNeeded();
      await pg
        .locator('a[href="/register"]')
        .last()
        .evaluate((e) => e.click());
      await pg.locator("#teamName").waitFor();
      await pg.waitForTimeout(300);
      const s = await pg.evaluate(() => [
        scrollY,
        document.querySelector("h1").getBoundingClientRect().top,
        document.querySelector("header").getBoundingClientRect().bottom,
        document.querySelector("#teamName").getBoundingClientRect().top,
        innerHeight,
      ]);
      ok(
        "register opens at top, heading & form visible " + w,
        s[0] === 0 && s[1] - s[2] < 60 && s[3] < s[4],
        s,
      );
      await pg.evaluate(() => window.scrollTo(0, 500));
      await pg.reload();
      await pg.locator("#teamName").waitFor();
      await pg.waitForTimeout(300);
      ok("reload opens at top " + w, (await pg.evaluate(() => scrollY)) === 0);
    }
    await pg.setViewportSize({ width: 1280, height: 900 });
    await pg.goto(U + "/home");
    const order = await pg.evaluate(() =>
      [...document.querySelectorAll("main section")].map((s) => s.id),
    );
    ok(
      "home order",
      order.join() ===
        "hero,home-journey,special-prizes,event-highlights," +
          order[4] +
          "," +
          order[5],
      order,
    );
    {
      // One wheel notch moves a whole screen; below it the page scrolls freely.
      await pg.goto(U + "/home");
      await pg.locator("#hero-domains").waitFor();
      await pg.waitForTimeout(500);
      const at = () =>
        pg.evaluate(() => [
          scrollY,
          document.getElementById("hero-domains").getBoundingClientRect().top,
        ]);
      const wheel = async (d) => {
        await pg.mouse.move(640, 600);
        await pg.mouse.wheel(0, d);
        await pg.waitForTimeout(1500);
        return at();
      };
      const down = await wheel(100);
      ok("one scroll shows the domains", Math.abs(down[1] - 88) < 3, down);
      const on = await wheel(100);
      ok("then normal scrolling", Math.abs(on[0] - down[0] - 100) < 3, on);
      await wheel(-100);
      const up = await wheel(-100);
      ok("one scroll goes back to the top", up[0] === 0, up);
    }
    console.log(order.join());
    const nav = await pg.locator("header a").allInnerTexts();
    ok(
      "nav has no About/Gallery",
      !/about|gallery|venue/i.test(nav.join()),
      nav,
    );
    ok("title", /National Level/.test(await pg.title()), await pg.title());
    for (const [p, ps] of [
      ["Artificial", "aiml"],
      ["IoT", "iot"],
      ["Cybersecurity", "cyber"],
      ["Web", "web"],
      ["First-Year", "first-year"],
    ]) {
      await pg.goto(U + "/home");
      await pg
        .locator('.hero-domain-link[aria-label^="' + p + '"]')
        .evaluate((e) => e.click());
      await pg.waitForTimeout(400);
      ok("orbit " + p, pg.url().endsWith(ps), pg.url());
    }
    {
      const ids = new Set();
      for (let i = 0; i < 5; i++) {
        await pg.goto(U + "/domains");
        await pg.locator(".domain-card").nth(i).click({ force: true });
        await pg.locator('a[href*="UDB27-"]').first().waitFor();
        for (const h of await pg
          .locator('main a[href*="UDB27-"]')
          .evaluateAll((a) => a.map((x) => x.pathname)))
          ids.add(h);
      }
      ok("100 PS rows across the 5 domain pages", ids.size === 100, ids.size);
    }
    await pg.goto(U + "/domains");
    await pg.locator(".domain-card").first().waitFor();
    ok(
      "cards only, no list below",
      (await pg.locator(".domain-card").count()) === 5 &&
        (await pg.locator('a[href*="UDB27-"]').count()) === 0,
    );
    await pg.getByRole("searchbox").fill("IOT-003");
    ok("search", (await pg.locator('a[href*="UDB27-"]').count()) === 1);
    await pg.getByRole("searchbox").fill("zzzz");
    await pg.getByRole("button", { name: "Clear search and filter" }).click();
    await pg.getByRole("button", { name: "Cybersecurity" }).click();
    ok("filter", (await pg.locator('a[href*="UDB27-"]').count()) === 20);
    await pg.locator('a[href*="UDB27-CYBER-004"]').click();
    await pg.waitForTimeout(400);
    ok(
      "PS detail page",
      (await pg.locator("main").innerText()).includes("UDB27-CYBER-004"),
    );
    await pg.goto(U + "/register");
    ok(
      "Team ID help text gone",
      !/generated automatically|to generate it/i.test(
        await pg.locator("body").innerText(),
      ),
    );

    // important dates
    for (const [w, h] of [
      [1280, 800],
      [1440, 900],
      [390, 844],
    ]) {
      await pg.setViewportSize({ width: w, height: h });
      await pg.goto(U + "/domains");
      await pg.locator("h1").waitFor();
      if (w < 1280)
        await pg.getByRole("button", { name: /Open navigation/ }).click();
      const nv = pg.locator(
        w < 1280 ? "#mobile-navigation" : "nav[aria-label=Primary]",
      );
      const L = await nv.locator("a").allInnerTexts();
      ok(
        "nav order " + w,
        L.slice(0, 3).join("|") === "Home|Problem Statements|Important Dates",
        L,
      );
      if (w >= 1280) {
        const h2 = await pg.evaluate(() => [
          document.querySelector("header").getBoundingClientRect().height,
          ...[...document.querySelectorAll("nav[aria-label=Primary] a")].map(
            (a) => a.getBoundingClientRect().height,
          ),
        ]);
        ok(
          "nav on one line " + w,
          h2.slice(1).every((x) => x < 45),
          h2,
        );
      }
      await nv.getByText("Important Dates").click();
      await pg.waitForURL(/\/important-dates$/);
      await pg.waitForTimeout(1000);
      const y = await pg.evaluate(() => [
        document.querySelector("main h1").getBoundingClientRect().top,
        document.querySelector("header").getBoundingClientRect().bottom,
        innerHeight,
        document.documentElement.scrollWidth,
        innerWidth,
      ]);
      ok(
        "link lands on the section " + w,
        y[0] > y[1] && y[0] < y[2] / 2 && y[3] <= y[4],
        y,
      );
      const cur = await nv.locator("[aria-current=page]").allInnerTexts();
      ok(
        "only Important Dates is active " + w,
        cur.join() === "Important Dates",
        cur,
      );
      await pg.screenshot({ path: S + "/shots/dates" + w + ".png" });
    }
    await pg.setViewportSize({ width: 1280, height: 800 });
    await pg.locator("nav[aria-label=Primary]").getByText("Home").click();
    await pg.waitForTimeout(700);
    ok("Home returns to top", (await pg.evaluate(() => scrollY)) === 0);
    await pg
      .locator("nav[aria-label=Primary]")
      .getByText("Important Dates")
      .click();
    await pg.waitForTimeout(700);
    ok("link works again", /important-dates$/.test(pg.url()));
    const T = pg.getByRole("table", { name: "Important Dates" });
    ok(
      "3 columns, 4 rows",
      (await T.getByRole("columnheader").count()) === 3 &&
        (await T.getByRole("row").count()) === 5,
    );
    ok(
      "no buttons or links in the section",
      (await pg.locator("main table a,main table button").count()) === 0,
    );
    const want = [
      [
        "Sample PPT Availability",
        "19 January – 10 February 2027",
        "The sample PPT will be available throughout this period to help participants understand the expected presentation format and prepare their submissions.",
      ],
      [
        "Round 1 – Online Registration & PPT Submission",
        "Closes on 10 February 2027",
        "Teams must complete their registration and submit their innovative ideas through a PPT before the deadline.",
      ],
      [
        "Round 1 – PPT Evaluation & Shortlisting",
        "After 10 February 2027",
        "Submitted presentations will be evaluated based on innovation, feasibility and problem-solving approach. Shortlisted teams will qualify for Round 2.",
      ],
      [
        "Round 2 – Prototype Development & Final Showcase",
        "19–20 February 2027",
        "Shortlisted teams will develop their prototypes and present their solutions to the evaluation panel.",
      ],
    ];
    const got = await pg.evaluate(() =>
      [...document.querySelectorAll("main table tbody tr")].map((r) =>
        [...r.children].map((c) => c.textContent),
      ),
    );
    ok("dates verbatim", JSON.stringify(got) === JSON.stringify(want), got);
    await pg.reload();
    await pg.waitForTimeout(800);
    ok(
      "dates page survives a reload",
      (await pg.locator("main table").count()) === 1 &&
        /^Important Dates/.test(await pg.title()),
    );
    await pg.goto(U + "/home");
    await pg.waitForTimeout(800);
    ok(
      "home has no Important Dates section",
      (await pg.locator("main").getByText("Important Dates").count()) === 0 &&
        (await pg.locator("main table").count()) === 0,
    );
    const ft = await pg.locator("footer").innerText(),
      tel = await pg
        .locator('footer a[href^="tel:"]')
        .evaluateAll((a) => a.map((x) => x.getAttribute("href")));
    ok(
      "footer: query line and the two numbers only",
      /For any queries, contact/.test(ft) &&
        tel.join() === "tel:+919392824219,tel:+918499801605" &&
        !/8500216667|7997266366|Tiru|Avinash/.test(ft),
      [tel, ft],
    );
    await pg.locator("footer").scrollIntoViewIfNeeded();
    await pg.waitForTimeout(500);
    await pg.locator("footer").screenshot({ path: S + "/shots/foot.png" });
    const ht = await pg.locator("body").innerText();
    ok(
      "home: fees, deadline, contact",
      /₹50 per Avenger/.test(ht) &&
        /₹800 per Avenger/.test(ht) &&
        /10 February 2027, 11:59 PM IST/.test(ht) &&
        ht.includes("srkreccsibody@gmail.com") &&
        !/srkrcsiofficial|csibodyevents/.test(ht),
    );
    await pg.goto(U + "/register");
    await pg.locator("#teamName").waitFor();
    const rt = await pg.locator("body").innerText();
    ok(
      "register: deadline, both fees, contact",
      /10 February 2027, 11:59 PM IST/.test(rt) &&
        /₹800 per Avenger/.test(rt) &&
        /₹50/.test(rt) &&
        rt.includes("srkreccsibody@gmail.com"),
      rt.slice(0, 600),
    );
    for (const [n, f] of [
      [4, 200],
      [5, 250],
      [6, 300],
    ]) {
      await pg
        .getByText(n + " Avengers", { exact: true })
        .first()
        .click();
      ok(
        n + " Avengers → ₹" + f,
        (await pg.locator("aside").innerText()).includes("₹" + f),
        0,
      );
    }
    // after the deadline
    const lc = await b.newContext({ viewport: { width: 1280, height: 800 } });
    const lp = await lc.newPage();
    await lp.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    await lp.clock.install({ time: new Date("2027-02-10T23:59:50+05:30") });
    await lp.goto(U + "/register");
    await lp.locator("#teamName").waitFor();
    ok("open 10 s before the deadline", true);
    await lp.clock.runFor(20000);
    await lp.getByText("Registrations are closed").waitFor({ timeout: 5000 });
    ok(
      "open page closes at the deadline",
      (await lp.locator("#teamName").count()) === 0,
    );
    await lp.screenshot({ path: S + "/shots/closed.png" });
  } catch (e) {
    bad++;
    console.log("STOP", String(e).slice(0, 500));
    await pg.screenshot({ path: S + "/shots/fail1.png", fullPage: true });
  }
  console.log("errors", errs);
  console.log(bad ? "FAILED " + bad : "ALL PASS");
  await b.close();
})();
