// Registration of teams of 4, 5 and 6 without T-shirt sizes, and the exports.
const { chromium } = require("playwright");
const fs = require("fs");
const S = process.env.WORK;
let bad = 0;
const ok = (n, c, x) => {
  if (!c) bad++;
  console.log(
    (c ? "PASS " : "FAIL ") +
      n +
      (c ? "" : " -> " + JSON.stringify(x)?.slice(0, 500)),
  );
};
const U = "http://localhost:5174";
const ids = {};
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const k = Date.now() % 1e7;
  const run = async (size, w, h) => {
    const pg = await (
      await b.newContext({ viewport: { width: w, height: h } })
    ).newPage();
    pg.setDefaultTimeout(9000);
    pg.on("pageerror", (e) => errs.push("" + e));
    await pg.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    const T = size + " members: ";
    try {
      const next = () => pg.getByRole("button", { name: "Continue" }).click();
      const noShirt = async () =>
        !/shirt size/i.test(await pg.locator("main").innerText());
      const names = () => pg.locator('input[id$="-fullName"]');
      const pick = async (s) => pg.getByRole("radiogroup").count(),
        setSize = (n) =>
          pg.getByRole("button", { name: n + " Avengers" }).click();
      const member = async (n) => {
        const p = `#m${n}`;
        await pg.fill(p + "-fullName", "Shirt Person " + n);
        await pg.selectOption(p + "-year", "2nd Year");
        await pg.selectOption(p + "-branch", "IT");
        await pg.fill(p + "-regno", `T${size}${k}${n}`);
        await pg.fill(p + "-email", `t${n}.${size}.${k}@example.com`);
        await pg
          .locator(`[data-member="${n}"]`)
          .getByRole("button", { name: "SRKR" })
          .click();
      };
      await pg.goto(U + "/register");
      await pg.fill("#teamName", `Shirt ${size} ${k}`);
      await setSize(size);
      await pg.getByText("Reserved", { exact: true }).waitFor();
      await next();
      await pg.locator("#m1-whatsapp").waitFor();
      ok(T + "leader is not asked for a size", await noShirt());
      await member(1);
      await pg.fill("#m1-whatsapp", "9876543210");
      await pg.fill("#m1-alternate", "9876543211");
      if (size === 6)
        await pg.screenshot({
          path: S + "/shots/t-leader.png",
          fullPage: true,
        });
      await next();
      await pg.getByText("Avenger Details").waitFor();
      ok(
        T + "one form for every other member, no size",
        (await names().count()) === size - 1 && (await noShirt()),
      );
      for (let n = 2; n <= size; n++) await member(n);
      ok(
        T + "no overflow at " + w,
        await pg.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await pg.screenshot({
        path: S + `/shots/t-m${size}.png`,
        fullPage: true,
      });
      if (size === 6) {
        const back = () =>
          pg
            .getByRole("button", { name: /^Back$|Previous/ })
            .first()
            .click();
        const go = async (n) => {
          await back();
          await pg.locator("#m1-fullName").waitFor();
          await back();
          await setSize(n);
          await next();
          await pg.locator("#m1-fullName").waitFor();
          ok(
            "leader kept after changing to " + n,
            (await pg.inputValue("#m1-fullName")) === "Shirt Person 1",
          );
          await next();
          await pg.getByText("Avenger Details").waitFor();
        };
        await go(4);
        ok(
          "6→4: two members and their fields removed",
          (await names().count()) === 3,
        );
        await go(5);
        ok(
          "4→5: new member is empty, others kept",
          (await names().count()) === 4 &&
            (await pg.inputValue("#m5-fullName")) === "" &&
            (await pg.inputValue("#m4-fullName")) === "Shirt Person 4",
        );
        await go(6);
        ok("5→6: sixth form appears", (await names().count()) === 5);
        await member(5);
        await member(6);
      }
      await next();
      await pg.locator("#problemStatementId").waitFor();
      await pg.locator("button[aria-pressed]", { hasText: "IoT" }).click();
      await pg.selectOption("#problemStatementId", "UDB27-IOT-003");
      await next();
      await pg.locator("#payment-screenshot").setInputFiles(S + "/contact.png");
      await pg
        .getByLabel(/Transaction ID/)
        .fill("9" + size + String(k).padStart(10, "0"));
      await next();
      const sub = pg.getByRole("button", { name: /Confirm & Submit/ });
      await sub.waitFor();
      const rv = await pg.locator("main").innerText();
      ok(
        T + "review has no size and the unchanged fee",
        !/shirt size/i.test(rv) && rv.includes("₹" + size * 50),
        rv.slice(0, 300),
      );
      ids[size] = rv.match(/UDB27-T-\d+/)[0];
      await sub.click();
      await pg.getByText("Register another team").waitFor();
      ok(T + "submitted", true);
    } catch (e) {
      bad++;
      console.log("STOP " + size, String(e).slice(0, 400));
      await pg.screenshot({ path: S + "/shots/fail-t" + size + ".png" });
    }
  };
  await Promise.all([run(4, 390, 844), run(5, 820, 1100), run(6, 1280, 900)]);
  const a = await (
    await b.newContext({ viewport: { width: 1360, height: 900 } })
  ).newPage();
  a.setDefaultTimeout(9000);
  a.on("pageerror", (e) => errs.push("" + e));
  await a.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  try {
    await a.goto(U + "/admin/login");
    await a.fill("#admin-email", "admin@test.local");
    await a.fill("#admin-password", "password1");
    await a.click("button[type=submit]");
    await a.waitForURL(/\/admin$/);
    const nav = async (n) => {
      await a.locator("nav").getByRole("button", { name: n }).first().click();
      await a.waitForTimeout(1200);
    };
    await nav("Registrations");
    await a.fill("#reg-search", ids[6]);
    for (const n of await a
      .getByRole("button", { name: /CSV|Export|Participants/i })
      .all()) {
      const nm = await n.innerText();
      const [d] = await Promise.all([a.waitForEvent("download"), n.click()]);
      const f = S + "/shots/x.csv";
      await d.saveAs(f);
      const c = fs.readFileSync(f, "utf8");
      if (/participants/.test(d.suggestedFilename())) {
        // Stored without compression, so the rows can be read as they are.
        fs.copyFileSync(f, S + "/shots/participants.xlsx");
        const L = c.match(/<row .*?<\/row>/g);
        ok(
          "participants Excel: one row per member, no sizes",
          d.suggestedFilename().endsWith(".xlsx") &&
            c.startsWith("PK") &&
            L.length === 7 &&
            !/shirt size/i.test(L[0]) &&
            L.slice(1).every((x, i) => x.includes("Shirt Person " + (i + 1))),
          c,
        );
      } else
        ok(
          nm + ": no sizes",
          c.includes(ids[6]) && !/shirt size/i.test(c),
          c.slice(0, 600),
        );
    }
    await a
      .locator("tr", { hasText: ids[6] })
      .first()
      .getByRole("button")
      .first()
      .click();
    const dl = a.getByRole("dialog");
    await dl.getByText("Shirt Person 6").first().waitFor();
    ok(
      "Admin Team Details: no sizes",
      !/shirt size/i.test(await dl.innerText()),
    );
    await a.waitForTimeout(500);
    await a.screenshot({ path: S + "/shots/t-admin.png" });
  } catch (e) {
    bad++;
    console.log("STOP admin", String(e).slice(0, 400));
    await a.screenshot({ path: S + "/shots/fail-ta.png" });
  }
  console.log("errors", errs);
  console.log(bad ? "FAILED " + bad : "ALL PASS");
  await b.close();
})();
