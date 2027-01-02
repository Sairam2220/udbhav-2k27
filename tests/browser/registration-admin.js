// A registration in the browser, then review, shortlist, Round 2, reports, lead view.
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
    await pg.goto("http://localhost:5174/register");
    await pg
      .locator("#teamName")
      .pressSequentially("Browser " + k, { delay: 40 });
    await pg.getByText("Reserved", { exact: true }).waitFor();
    const id = await tid();
    ok("Team ID format " + id, /^UDB27-T-\d+$/.test(id), id);
    ok("one request while typing", gen === 1, gen);
    await pg
      .getByRole("radio", { name: "5 Avengers" })
      .click({ force: true })
      .catch(() => pg.getByText("5 Avengers").click());
    await pg.locator("#teamName").fill("Renamed " + k);
    await pg.waitForTimeout(1500);
    ok(
      "ID stable after rename and size change",
      (await tid()) === id && gen === 1,
      [await tid(), gen],
    );
    await pg.reload();
    await pg.waitForTimeout(1500);
    ok("ID stable after reload", (await tid()) === id && gen === 1, [
      await tid(),
      gen,
    ]);
    await pg.getByText("4 Avengers").first().click();
    await pg.screenshot({ path: S + "/shots/w1.png" });
    const next = () => pg.getByRole("button", { name: "Continue" }).click();
    const fill = async (sel, v) => {
      const l = pg.locator(sel);
      if ((await l.evaluate((e) => e.tagName)) === "SELECT")
        await l.selectOption(v);
      else await l.fill(v);
    };
    const member = async (i) => {
      const root = await pg
        .locator(`[id$="-fullName"]`)
        .nth(i)
        .getAttribute("id");
      const p = "#" + root.replace("-fullName", "");
      await fill(p + "-fullName", "Test Person " + i);
      await fill(p + "-year", "2nd Year");
      await fill(p + "-branch", "IT").catch(() =>
        pg.locator(p + "-branch").selectOption({ index: 1 }),
      );
      await fill(
        p + "-regno",
        "B" +
          k +
          i +
          ((await pg.locator('[id$="-whatsapp"]').count()) ? "L" : "M"),
      );
      await fill(
        p + "-email",
        `b${i}${await pg.locator('[id$="-whatsapp"]').count()}.${k}@example.com`,
      );
      await pg
        .locator("form,main")
        .first()
        .locator("button", { hasText: /^SRKR$/ })
        .nth(i)
        .click();
    };
    await next();
    await pg.locator('[id$="-whatsapp"]').waitFor();
    await member(0);
    await fill('[id$="-whatsapp"]', "9876543210");
    await fill('[id$="-alternate"]', "9876543211");
    await next();
    await pg.getByText("Avenger Details").waitFor();
    for (let i = 0; i < 3; i++) await member(i);
    await next();
    await pg.locator("#problemStatementId").waitFor();
    await pg.screenshot({ path: S + "/shots/w4.png" });
    ok(
      "five domains, first-year locked for 2nd year",
      (await pg.locator("main button[aria-pressed]").count()) === 5 &&
        (await pg
          .locator("main button[aria-pressed]", { hasText: "First-Year" })
          .isDisabled()),
    );
    await pg.locator("button[aria-pressed]", { hasText: "IoT" }).click();
    await pg.locator("#problemStatementId").selectOption("UDB27-IOT-003");
    await next();
    await pg.locator("#payment-screenshot").waitFor({ state: "attached" });
    await pg.locator("#payment-screenshot").setInputFiles(S + "/contact.png");
    await pg
      .getByLabel(/Transaction ID/)
      .fill("6" + String(k).padStart(11, "0"));
    await pg.screenshot({ path: S + "/shots/w5.png" });
    await next();
    await pg.getByRole("button", { name: /Confirm & Submit/ }).waitFor();
    ok("review shows ID", (await pg.locator("body").innerText()).includes(id));
    await pg.getByRole("button", { name: /Confirm & Submit/ }).click();
    await pg.getByText("Register another team").waitFor();
    await pg.waitForTimeout(800);
    const t = await pg.locator("body").innerText();
    ok("submitted with the same Team ID", t.includes(id));
    await pg.screenshot({ path: S + "/shots/w6.png" });
    // admin
    const shot = (p, n, o = {}) =>
      p.screenshot({ path: S + "/shots/" + n + ".png", ...o });
    const nav = async (p, n) => {
      await p.locator("nav").getByRole("button", { name: n }).first().click();
      await p.waitForTimeout(1300);
    };
    const main = (p) => p.locator("main").last().innerText();
    await pg.goto("http://localhost:5174/admin/login");
    await shot(pg, "n-login");
    await pg.fill("#admin-email", "admin@test.local");
    await pg.fill("#admin-password", "password1");
    await pg.click("button[type=submit]");
    await pg.waitForURL(/\/admin$/);
    await pg.waitForTimeout(2000);
    const NAVS = [
      "Overview",
      "Registrations",
      "Payment Verification",
      "Payment Verifiers",
      "Team Management",
      "Lab Lead / Tech Lead",
      "Hackathon Task Board",
      "PPT & Evaluation",
      "PPT Submissions",
      "Analytics",
      "Technical Operations",
      "Audit Logs",
      "Reports",
      "Settings",
    ];
    for (const n of NAVS) {
      const e0 = errs.length;
      await nav(pg, n);
      await pg.waitForTimeout(
        n[0] === "T" || n[0] === "P" || n === "Analytics" ? 2500 : 300,
      );
      const tx = await main(pg);
      ok(
        "admin: " + n,
        errs.length === e0 &&
          !/Something went wrong|Failed to|Could not/.test(tx) &&
          !/[Cc]oordinator(?!@)/.test(tx),
        [
          errs.slice(e0),
          tx.match(/.{0,60}(oordinator|Could not).{0,60}/),
          tx.slice(0, 200),
        ],
      );
      await shot(pg, "n-" + n.split(" ")[0], { fullPage: true });
    }
    for (const n of [
      "Emails",
      "Certificates",
      "Sample PPT",
      "Tasks",
      "Homepage feature",
    ]) {
      const e0 = errs.length;
      await pg.getByRole("tab", { name: n }).click();
      await pg.waitForTimeout(900);
      const tx = await main(pg);
      ok(
        "settings: " + n,
        errs.length === e0 && tx.length > 150 && !/Could not/.test(tx),
        [errs.slice(e0), tx.slice(0, 200)],
      );
      await shot(pg, "n-set-" + n.split(" ")[0]);
    }
    const row = () => pg.locator("tr", { hasText: id }).first();
    const conf = async () => {
      await nav(pg, "Overview");
      const tx = await main(pg);
      return {
        c: +tx.match(/Confirmed teams\s+([\d,]+)/)[1].replace(/,/g, ""),
        r: +tx.match(/Total verified revenue\s+₹([\d,]+)/)[1].replace(/,/g, ""),
      };
    };
    const m0 = await conf();
    await nav(pg, "Registrations");
    await pg.fill("#reg-search", id);
    ok(
      "screenshot upload is not confirmed",
      /Under Verification|Payment Submitted/.test(await row().innerText()),
      await row().innerText(),
    );
    await nav(pg, "Payment Verification");
    await pg.fill("#pay-search", id);
    await pg.getByRole("tab", { name: /^All/ }).click();
    await row().getByText("₹50 × 4 Avengers").waitFor();
    await row()
      .getByRole("button", { name: /^Review:/ })
      .click();
    const dl = pg.getByRole("dialog").first();
    await dl.getByRole("img", { name: /screenshot/i }).waitFor();
    await pg.waitForTimeout(600);
    await shot(pg, "n-review");
    const dt = await dl.innerText();
    ok(
      "review shows everything",
      [
        "₹200",
        "6" + String(k).padStart(11, "0"),
        "Test Person 0",
        "9876543210",
        "Checks before approval",
        "Verification history",
      ].every((x) => dt.includes(x)),
      dt.slice(0, 900),
    );
    await dl.getByRole("button", { name: "Zoom in" }).click();
    ok("zoom", (await dl.innerText()).includes("150%"));
    await dl.locator("#payment-note").fill("Asked the treasurer");
    await dl.getByRole("button", { name: "Add note" }).click();
    await dl.getByText("Asked the treasurer").last().waitFor();
    ok("internal note in history", true);
    await dl.getByRole("button", { name: "Mark as Verified" }).click();
    ok(
      "no approval without receipt",
      /Enter the amount/.test(await dl.innerText()),
    );
    await dl.locator("#received-amount").fill("100");
    await dl.getByRole("button", { name: "Mark as Verified" }).click();
    ok("wrong amount refused", /must be ₹200/.test(await dl.innerText()));
    await dl.locator("#received-amount").fill("200");
    await dl
      .locator("#received-on")
      .fill(new Date().toISOString().slice(0, 10));
    await dl.getByRole("button", { name: "Mark as Verified" }).click();
    ok(
      "receipt must be ticked",
      /Confirm that you found/.test(await dl.innerText()),
    );
    await dl.locator("#receipt-confirmed").check();
    await dl.getByRole("button", { name: "Mark as Verified" }).click();
    await pg.getByRole("button", { name: "Yes, continue" }).waitFor();
    await shot(pg, "n-confirm");
    await pg.getByRole("button", { name: "Yes, continue" }).click();
    await pg.getByText("Round 1 payment verified").waitFor();
    ok("approved", true);
    await pg.getByText("The email was sent to").waitFor();
    await shot(pg, "n-emaildue");
    await pg.keyboard.press("Escape");
    await pg.waitForTimeout(500);
    const m1 = await conf();
    ok("confirmed +1, revenue +200", m1.c === m0.c + 1 && m1.r === m0.r + 200, [
      m0,
      m1,
    ]);
    await shot(pg, "n-Overview", { fullPage: true });
    const wpg = new (require("pg").Pool)({
      host: "127.0.0.1",
      port: 55432,
      user: "postgres",
      database: "udb",
    });
    await wpg.query(
      "insert into ppt_submissions(team_id,external_url,evaluation_status,score,recommended) select id,'https://x.example','completed',80,true from teams where team_id=$1",
      [id],
    );
    await nav(pg, "Team Management");
    await pg.fill("#team-search", id);
    await row().getByRole("button", { name: "Shortlist", exact: true }).click();
    await pg.getByRole("button", { name: "Shortlist team" }).click();
    await row().getByRole("button", { name: "Undo shortlist" }).waitFor();
    ok("admin shortlists", true);
    await row().getByRole("button", { name: "Details" }).click();
    await pg.getByRole("dialog").getByText("Test Person 2").waitFor();
    await shot(pg, "n-team");
    await pg.keyboard.press("Escape");
    await pg.waitForTimeout(400);
    ok(
      "drawer closes with Escape",
      (await pg.getByRole("dialog").count()) === 0,
    );
    const r2 = await b.newContext({ viewport: { width: 390, height: 844 } });
    const rp = await r2.newPage();
    rp.setDefaultTimeout(8000);
    rp.on(
      "console",
      (m) =>
        m.type() === "error" &&
        !/ERR_FAILED/.test(m.text()) &&
        errs.push("r2 " + m.text()),
    );
    await rp.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    await rp.goto("http://localhost:5174/round-2");
    await rp.fill("#round2-team-id", id);
    await rp.fill("#round2-email", "b01." + k + "@example.com");
    await rp.getByRole("button", { name: "Find My Team" }).click();
    await rp.getByTestId("round2-total").waitFor();
    ok(
      "Round 2 page shows ₹3,200 for 4 Avengers",
      (await rp.getByTestId("round2-total").innerText()) === "₹3,200",
    );
    await rp.locator("#payment-screenshot").setInputFiles(S + "/contact.png");
    await rp.locator("#transactionId").fill("7" + String(k).padStart(11, "0"));
    await rp.getByRole("button", { name: "Submit Round 2 Payment" }).click();
    await rp.screenshot({ path: S + "/shots/round2-phone.png" });
    await rp.getByText(/Round 2 payment of ₹3,200/).waitFor();
    ok(
      "Round 2 submitted, form gone",
      (await rp.locator("#transactionId").count()) === 0,
    );
    const decide = async (tab, button, msg, done, round) => {
      await nav(pg, "Payment Verification");
      await pg.getByRole("button", { name: "Refresh", exact: true }).click();
      await pg.fill("#pay-search", id);
      await pg.getByRole("tab", { name: /^All/ }).click();
      await pg.selectOption("#pay-round", round);
      await row()
        .getByRole("button", { name: /^Review:/ })
        .click();
      const d = pg.getByRole("dialog").first();
      await d.getByRole("tab", { name: tab, exact: true }).click();
      await d.locator("#reason-code").selectOption({ index: 1 });
      await d.locator("#reject-reason").fill(msg);
      await d.getByRole("button", { name: button }).click();
      await pg.getByRole("button", { name: "Yes, continue" }).click();
      await pg.getByText("payment " + done).waitFor();
      await pg.keyboard.press("Escape");
      await pg.waitForTimeout(700);
    };
    const again = async () => {
      await rp.getByRole("button", { name: "Change team" }).click();
      await rp.getByRole("button", { name: "Find My Team" }).click();
    };
    await decide(
      "Correction Required",
      "Request Correction",
      "Screenshot unreadable",
      "sent back for correction",
      "2",
    );
    await again();
    await rp.getByText("Reason: Screenshot unreadable").waitFor();
    await rp.locator("#payment-screenshot").setInputFiles(S + "/contact.png");
    await rp.locator("#transactionId").fill("8" + String(k).padStart(11, "0"));
    await rp.getByRole("button", { name: "Submit Round 2 Payment" }).click();
    await rp.getByText("8" + String(k).padStart(11, "0")).waitFor();
    await rp.waitForTimeout(500);
    ok(
      "corrected evidence sent",
      (await rp.locator("#transactionId").count()) === 0,
    );
    await decide(
      "Reject",
      "Reject Permanently",
      "Amount not received",
      "rejected",
      "2",
    );
    await again();
    await rp.getByText("Round 2 payment of").waitFor();
    ok(
      "rejected by an admin: final, no form",
      /Rejected/.test(await rp.locator("main").innerText()) &&
        (await rp.locator("#transactionId").count()) === 0,
    );
    const m2 = await conf();
    ok("rejected Round 2 adds no revenue", m2.r === m1.r && m2.c === m1.c, [
      m1,
      m2,
    ]);
    // downloads
    await nav(pg, "Reports");
    for (const n of [
      "Confirmed registrations",
      "Verified payments",
      "Revenue by round",
      "Audit activity",
    ]) {
      const [d] = await Promise.all([
        pg.waitForEvent("download"),
        pg.getByRole("button", { name: `Download ${n} as CSV` }).click(),
      ]);
      const f = S + "/shots/" + d.suggestedFilename();
      await d.saveAs(f);
      const c = require("fs").readFileSync(f, "utf8");
      ok(
        "report " + n,
        c.trim().split("\n").length > 1 &&
          (n !== "Confirmed registrations" || c.includes(id)),
        c.slice(0, 200),
      );
      await pg.getByText("rows downloaded").waitFor();
    }
    await nav(pg, "Audit Logs");
    await pg.fill("#audit-search", "Asked");
    await pg.fill("#audit-search", "");
    await pg.waitForTimeout(1200);
    const au = await main(pg);
    ok(
      "audit log shows decision",
      /Payment rejected/i.test(au),
      au.slice(0, 400),
    );
    await shot(pg, "n-Audit");
    await nav(pg, "Analytics");
    await pg.waitForTimeout(1500);
    await shot(pg, "n-Analytics", { fullPage: true });
    await pg.locator("#an-domain").selectOption({ index: 1 });
    await pg.waitForTimeout(1500);
    ok("analytics filter", /Clear filters/.test(await main(pg)));
    // lead
    await nav(pg, "Lab Lead / Tech Lead");
    const cr = pg.locator("tr", { hasText: "wizc@test.local" });
    const btn = cr.getByRole("button", { name: /^IoT & Smart/ });
    if ((await btn.getAttribute("aria-pressed")) !== "true") {
      await btn.click();
      await pg.getByText("Domain access updated").waitFor();
    }
    await shot(pg, "n-Lab", { fullPage: true });
    const c2 = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const cp = await c2.newPage();
    cp.setDefaultTimeout(8000);
    cp.on(
      "console",
      (m) =>
        m.type() === "error" &&
        !/ERR_FAILED/.test(m.text()) &&
        errs.push("lead " + m.text()),
    );
    await cp.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    await cp.goto("http://localhost:5174/task_adder/login");
    await cp.locator("input[type=email]").fill("wizc@test.local");
    await cp.locator("input[type=password]").fill("password1");
    await cp.click("button[type=submit]");
    await cp.waitForURL(/task_adder$/);
    await cp.waitForTimeout(1500);
    for (const n of [
      "Overview",
      "Teams",
      "Hackathon Task Board",
      "PPT & Evaluation",
      "Analytics",
      "Technical Operations",
      "Tasks",
    ]) {
      await nav(cp, n);
      await cp.waitForTimeout(n === "Technical Operations" ? 2500 : 300);
      const tx = await main(cp);
      ok(
        "lead: " + n,
        !/Could not|revenue|₹|[Cc]oordinator(?!-api|@)/i.test(tx),
        tx.match(/.{0,60}(oordinator|Could not|revenue|₹).{0,60}/i),
      );
      await shot(cp, "n-lead-" + n.split(" ")[0], { fullPage: true });
    }
    await wpg.query(
      "delete from ppt_submissions where team_id=(select id from teams where team_id=$1)",
      [id],
    );
    await cp.reload();
    await cp.waitForTimeout(1500);
    await nav(cp, "PPT & Evaluation");
    await cp.fill("#ppt-search", id);
    const lr = cp.locator("tr", { hasText: id }).first();
    await lr.getByRole("button", { name: "Add PPT" }).click();
    const ld = cp.getByRole("dialog").first();
    await ld.getByText("Test Person 0").first().waitFor();
    const lt = await ld.innerText();
    ok(
      "lead sees members, no contacts or payments",
      !lt.includes("9876543210") &&
        !lt.includes("@example.com") &&
        !lt.includes("BRW"),
      lt.slice(0, 500),
    );
    ok(
      "shortlisted team is locked for leads",
      (await ld.locator("#ppt-file").count()) === 0,
    );
    await cp.keyboard.press("Escape");
    await nav(pg, "Team Management");
    await pg.fill("#team-search", id);
    await row().getByRole("button", { name: "Details" }).click();
    const ad = pg.getByRole("dialog").first();
    await ad.locator("#ppt-url").fill("https://drive.google.com/x");
    await ad.getByRole("button", { name: "Save PPT" }).click();
    await ad.locator("#evaluation-score").fill("88");
    await ad.getByText("Recommend", { exact: true }).click();
    await ad.locator("#evaluation-status").selectOption("completed");
    await ad.locator("#evaluation-notes").fill("Strong idea");
    await ad.getByRole("button", { name: "Save Evaluation" }).click();
    await ad.getByText("Evaluation saved.").waitFor();
    await pg.waitForTimeout(600);
    await shot(pg, "n-eval");
    ok("PPT recorded and evaluated", true);
    await cp.goto("http://localhost:5174/admin");
    await cp.waitForTimeout(1500);
    ok(
      "lead kept out of admin",
      !/Payment Verification/.test(await cp.locator("body").innerText()),
      cp.url(),
    );
  } catch (e) {
    bad++;
    console.log("STOP", String(e).slice(0, 500));
    await pg.screenshot({ path: S + "/shots/fail.png", fullPage: true });
  }
  console.log("errors", errs);
  console.log(bad ? "FAILED " + bad : "ALL PASS");
  await b.close();
  process.exit();
})();
