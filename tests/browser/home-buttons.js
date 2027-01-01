// The optional buttons stand below Know Your Payment Status, in one column.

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
  const open = async (w, h) => {
    const p = await (
      await b.newContext({ viewport: { width: w, height: h } })
    ).newPage();
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => errs.push("" + e));
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    return p;
  };
  const a = await open(1360, 900);
  try {
    await a.goto(U + "/admin/login");
    await a.fill("#admin-email", "admin@test.local");
    await a.fill("#admin-password", "password1");
    await a.click("button[type=submit]");
    await a.waitForURL(/\/admin$/);
    await a
      .locator("nav")
      .getByRole("button", { name: "Settings" })
      .first()
      .click();
    await a.getByRole("tab", { name: "Homepage feature" }).click();
    const names = { ppt: "Sample PPT", board: "Hackathon Task Board" };
    const grp = (k) =>
      a.getByRole("radiogroup", { name: names[k] + " – Home Page Visibility" });
    await grp("ppt").waitFor();
    const set = async (k, on) => {
      const r = grp(k).getByRole("radio", {
        name: on ? "Show on Home Page" : "Hide from Home Page",
      });
      if ((await r.getAttribute("aria-checked")) === "true") return;
      await r.click();
      for (
        let i = 0;
        i < 40 && (await r.getAttribute("aria-checked")) !== "true";
        i++
      )
        await a.waitForTimeout(100);
    };
    // ---- every combination of the optional buttons at every width
    const widths = [
      [1366, 768],
      [1440, 900],
      [1920, 1080],
      [1366, 600],
      [1024, 768],
      [768, 1024],
      [430, 932],
      [390, 844],
      [375, 812],
      [360, 740],
      [320, 640],
    ];
    const sizes = await Promise.all(widths.map(([w, h]) => open(w, h)));
    const reference = {};
    /** What is wrong with the column of buttons on this page, if anything. */
    const problems = async (p, [w, h], want) => {
      const large = w >= 1024,
        wrong = [];
      const answers = ["home_buttons", "feature"].map((action) =>
        p.waitForResponse(
          (r) =>
            /public-content/.test(r.url()) &&
            r.request().postData()?.includes(`"${action}"`),
        ),
      );
      await p.goto(U + "/home");
      await Promise.all(answers);
      await p.waitForTimeout(200);
      if (!large) {
        await p.getByRole("button", { name: "Open navigation menu" }).click();
        await p.waitForTimeout(450);
      }
      const r = await p.evaluate((large) => {
        const root = document.querySelector(
          large ? 'nav[aria-label="Quick links"]' : "#mobile-navigation",
        );
        return {
          links: [...root.querySelectorAll("a")]
            .filter((e) => e.offsetHeight)
            .map((e) => {
              const box = e.getBoundingClientRect(),
                range = document.createRange();
              range.selectNodeContents(e);
              return {
                name: e.textContent.replace(/\s+/g, " ").trim(),
                left: Math.round(box.left),
                top: Math.round(box.top),
                bottom: Math.round(box.bottom),
                text: Math.round(range.getBoundingClientRect().left),
              };
            }),
          inHero: [...document.querySelectorAll("main a")].filter((e) =>
            /^(PPT Submission|Sample PPT|Hackathon Task Board|Tasks)$/.test(
              e.textContent.trim(),
            ),
          ).length,
          sideways: document.documentElement.scrollWidth - innerWidth,
        };
      }, large);
      const column = r.links.slice(
        r.links.findIndex((l) => l.name === "Know Your Payment Status"),
      );
      if (column.map((l) => l.name).join() !== want.join())
        wrong.push(["order", column.map((l) => l.name)]);
      if (new Set(column.map((l) => l.left)).size > 1) wrong.push("left edge");
      if (new Set(column.map((l) => l.text)).size > 1) wrong.push("text edge");
      const gaps = column.slice(1).map((l, i) => l.top - column[i].bottom);
      if (new Set(gaps).size > 1 || gaps.some((g) => g < 4 || g > 16))
        wrong.push(["spacing", gaps]);
      if (large && column[0].left !== 0) wrong.push("not at the screen edge");
      if (!large && Math.abs(r.links[0].text - column[0].text) > 1)
        wrong.push("not in line with the menu");
      if (large && column.at(-1).bottom > h) wrong.push("below the window");
      reference[w + "x" + h] ??= column[0].top;
      if (reference[w + "x" + h] !== column[0].top)
        wrong.push("Know Your Payment Status moved");
      if (r.inHero) wrong.push("button in the hero");
      if (r.sideways > 0) wrong.push("sideways scrolling");
      return wrong;
    };
    const { q, pg } = require("../backend/lib");
    const [old] = await q("select * from homepage_feature where id=1");
    const store = (ppt, sample, board, slot, fallback) =>
      q(
        "update homepage_feature set ppt_submission_visible=$1,sample_ppt_visible=$2,task_board_visible=$3,selected_feature=$4,fallback_to_other=$5",
        [ppt, sample, board, slot, fallback],
      );
    for (let n = 0; n < 16; n++) {
      const [ppt, sample, board, tasks] = [1, 2, 4, 8].map((x) => !!(n & x));
      await store(ppt, sample, board, tasks ? "tasks" : "none", false);
      const want = ["Know Your Payment Status"];
      if (ppt) want.push("PPT Submission");
      if (sample) want.push("Sample PPT");
      if (board) want.push("Hackathon Task Board");
      if (tasks) want.push("Tasks");
      const found = [];
      await Promise.all(
        sizes.map(async (p, i) => {
          const wrong = await problems(p, widths[i], want);
          if (wrong.length) found.push([widths[i][0], wrong]);
        }),
      );
      ok(
        "one aligned column at 11 sizes: " + want.join(", "),
        !found.length,
        found,
      );
      if (n === 15)
        for (const i of [0, 7])
          await sizes[i].screenshot({
            path: S + `/shots/h-${widths[i][0]}.png`,
          });
    }
    await store(
      old.ppt_submission_visible,
      old.sample_ppt_visible,
      old.task_board_visible,
      old.selected_feature,
      old.fallback_to_other,
    );
    await pg.end();

    // ---- the admin's switches
    await set("ppt", true);
    await set("board", true);
    const p = await open(1360, 900);
    await p.goto(U + "/home");
    await p.getByRole("link", { name: "Sample PPT", exact: true }).click();
    await p.waitForURL(/sample-ppt$/);
    ok("Sample PPT button opens its page", true);
    await p.goto(U + "/home");
    await set("ppt", false);
    await p.reload();
    await p.waitForTimeout(1500);
    ok(
      "change needs only a reload",
      (await p.getByRole("link", { name: "Sample PPT" }).count()) === 0 &&
        (await p
          .getByRole("link", { name: "Hackathon Task Board" })
          .count()) === 1,
    );
    await p.route(/functions\/v1\/public-content/, (r) => r.abort());
    await p.reload();
    await p.waitForTimeout(1500);
    ok(
      "loading fails → both hidden",
      (await p
        .getByRole("link", { name: /Sample PPT|Hackathon Task Board/ })
        .count()) === 0 &&
        (await p
          .getByRole("link", { name: "Know Your Payment Status" })
          .count()) === 1,
    );
    await a.reload();
    await grp("ppt").waitFor();
    ok(
      "settings persist",
      (await grp("ppt")
        .getByRole("radio", { name: "Hide from Home Page" })
        .getAttribute("aria-checked")) === "true" &&
        (await grp("board")
          .getByRole("radio", { name: "Show on Home Page" })
          .getAttribute("aria-checked")) === "true",
    );
    await set("board", false);
  } catch (e) {
    bad++;
    console.log("STOP", String(e).slice(0, 500));
    await a.screenshot({ path: S + "/shots/fail-a.png" });
  }
  console.log("errors", errs);
  console.log(bad ? "FAILED " + bad : "ALL PASS");
  await b.close();
})();
