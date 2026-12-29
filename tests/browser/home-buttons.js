// Home page button switches at three screen sizes.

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
    const pages = [
      ["desktop", await open(1360, 900)],
      ["tablet", await open(820, 1100)],
      ["mobile", await open(390, 844)],
    ];
    let base = {};
    for (const [pp, bd] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      await set("ppt", !!pp);
      await set("board", !!bd);
      if (pp && bd) {
        await a.waitForTimeout(400);
        await a.screenshot({ path: S + "/shots/h-admin.png" });
      }
      for (const [n, p] of pages) {
        await p.goto(U + "/");
        await p.waitForTimeout(1600);
        // On a busy machine the entrance animations can take longer than that.
        await p.evaluate(() =>
          Promise.all(
            document
              .getAnimations()
              .filter((x) => x.effect.getTiming().iterations !== Infinity)
              .map((x) => x.finished.catch(() => null)),
          ),
        );
        const hero = p.locator("main section").first();
        const reg = await hero
          .getByRole("link", { name: "Register Now", exact: true })
          .boundingBox();
        // Know Your Payment Status sits between Register Now and the switched buttons.
        const form = await hero.getByRole("search").boundingBox();
        const bx = async (x) => {
          const l = hero.getByRole("link", { name: x, exact: true });
          return (await l.count()) ? l.boundingBox() : null;
        };
        const P = await bx("Sample PPT"),
          B = await bx("Hackathon Task Board");
        const w = p.viewportSize().width,
          mid = (r) => r.x + r.width / 2;
        const t = `${n} ppt=${pp} board=${bd}`;
        ok(t + " shown/hidden", !!P === !!pp && !!B === !!bd, [P, B]);
        if (!pp && !bd) base[n] = reg;
        ok(
          t + " register unchanged",
          (n === "mobile" || Math.abs(reg.x - base[n].x) < 1) &&
            Math.abs(reg.width - base[n].width) < 1 &&
            Math.abs(reg.y - base[n].y) < 1,
          [reg, base[n]],
        );
        for (const r of [P, B].filter(Boolean))
          ok(
            t + " below Register",
            r.y >= form.y + form.height &&
              // The second one is stacked below the first on a phone.
              r.y - form.y - form.height < (n === "mobile" ? 100 : 40) &&
              form.y >= reg.y + reg.height &&
              form.y - reg.y - reg.height < 40,
            [reg, form, r],
          );
        const cx = await p.evaluate(() => {
          const c = document
            .querySelector("main section .cta-energy")
            .parentElement.getBoundingClientRect();
          return c.x + c.width / 2;
        });
        if (!!P !== !!B)
          ok(t + " centred", Math.abs(mid(P || B) - cx) < 2, [P || B, cx]);
        if (P && B)
          ok(
            t + (n === "mobile" ? " stacked" : " side by side"),
            n === "mobile"
              ? B.y >= P.y + P.height && Math.abs(mid(P) - mid(B)) < 1
              : Math.abs(P.y - B.y) < 1 &&
                  B.x > P.x + P.width &&
                  Math.abs((P.x + B.x + B.width) / 2 - cx) < 2,
            [P, B],
          );
        ok(
          t + " no overflow",
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        if ((pp && bd) || (!pp && bd && n === "desktop")) {
          await hero
            .getByRole("link", { name: "Register Now", exact: true })
            .evaluate((e) => e.scrollIntoView({ block: "center" }));
          await p.waitForTimeout(500);
          await p.screenshot({ path: S + `/shots/h-${n}${pp}${bd}.png` });
        }
      }
    }
    const p = pages[0][1];
    await p
      .locator("main section")
      .first()
      .getByRole("link", { name: "Sample PPT", exact: true })
      .click();
    await p.waitForURL(/sample-ppt$/);
    ok("Sample PPT button opens its page", true);
    await p.goto(U + "/");
    await set("ppt", false);
    await p.reload();
    await p.waitForTimeout(1500);
    ok(
      "change needs only a reload",
      (await p
        .locator("main")
        .getByRole("link", { name: "Sample PPT" })
        .count()) === 0,
    );
    await p.route(/functions\/v1\/public-content/, (r) => r.abort());
    await p.reload();
    await p.waitForTimeout(1500);
    ok(
      "loading fails → both hidden",
      (await p
        .locator("main section")
        .first()
        .getByRole("link", { name: /Sample PPT|Hackathon Task Board/ })
        .count()) === 0,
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
