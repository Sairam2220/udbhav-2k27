// Know Your Payment Status and PPT Submission as a visitor and as an admin.
const { chromium } = require("playwright"),
  path = require("path"),
  fs = require("fs"),
  crypto = require("crypto");
const { reg, fn, q, pg, login, today } = require("../backend/lib");
const S = process.env.WORK,
  U = "http://localhost:5174",
  FILE = (n) => path.join(__dirname, "../support/files", n);
const ok = (n, c, x) =>
  console.log(
    (c ? "PASS " : "FAIL ") +
      n +
      (c ? "" : " -> " + JSON.stringify(x)?.slice(0, 500)),
  );
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
(async () => {
  const T = await login("admin@test.local"),
    adm = (action, x) => fn("admin-api", { action, ...x }, T);
  await fetch("http://127.0.0.1:54398/?fault=");
  await q(
    "update homepage_feature set ppt_submission_visible=false,ppt_submission_open=false,ppt_submission_deadline=null,ppt_resubmission_allowed=false,ppt_drive_folder_id=null",
  );
  const leader = {};
  const team = async (name, approve) => {
    const b = reg({ d: "iot", ps: "UDB27-IOT-001", name });
    const id = (await fn("submit-registration", b)).j.teamId;
    leader[id] = b.members[0].email;
    if (approve) {
      const [p] = await q(
        "select p.id from payments p join teams t on t.id=p.team_id where t.team_id=$1",
        [id],
      );
      await fn(
        "admin-payment",
        {
          action: "approve",
          paymentId: p.id,
          receiptConfirmed: true,
          receivedAmount: 200,
          receivedOn: today,
        },
        T,
      );
    }
    return id;
  };
  const paid = await team("Iron Hackers", true),
    waiting = await team("Wait Watchers");
  const b = await chromium.launch(),
    errs = [];
  const open = async (w, h, o = {}) => {
    const p = await (
      await b.newContext({
        viewport: { width: w, height: h },
        timezoneId: "America/New_York",
        ...o,
      })
    ).newPage();
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => errs.push("" + e));
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    return p;
  };
  const shot = (p, n) => p.screenshot({ path: `${S}/shots/ppt-${n}.png` }),
    fits = (p) =>
      p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll("main section")].every(
            (e) => !e.scrollLeft,
          ),
      );
  const home = async (p) => {
    await p.goto(U + "/home");
    await p.waitForTimeout(1500);
  };
  /** Opens the status page: the left tab, or the menu on a phone. */
  const openStatus = async (p) => {
    const menu = p.getByRole("button", { name: "Open navigation menu" });
    if (p.viewportSize().width < 1024) await menu.click();
    await p.getByRole("link", { name: "Know Your Payment Status" }).click();
    await p.waitForURL(/\/payment-status$/);
    await p.getByRole("search").waitFor();
  };
  const d = await open(1360, 800),
    m = await open(390, 844),
    a = await open(1360, 900);
  let r;
  try {
    // ---- home page
    for (const [n, p] of [
      ["desktop", d],
      ["phone", m],
    ]) {
      await home(p);
      const h = p.locator("main section").first();
      ok(
        n + ": status search is not in the middle of the page",
        (await p
          .locator("main")
          .getByText("Know Your Payment Status")
          .count()) === 0,
      );
      const tab = p.getByRole("link", { name: "Know Your Payment Status" });
      if (n === "desktop") {
        const R = await p
            .getByRole("link", { name: "Register Now for UDBHAV 2K27" })
            .last()
            .boundingBox(),
          F = await tab.boundingBox();
        ok(
          "desktop: fixed on the left edge, directly below Register Now",
          R.x === 0 &&
            F.x === 0 &&
            F.y >= R.y + R.height &&
            F.y - R.y - R.height < 20 &&
            F.width <= 120,
          [R, F],
        );
        await p.mouse.wheel(0, 1500);
        await p.waitForTimeout(500);
        ok(
          "desktop: stays there while scrolling",
          Math.abs((await tab.boundingBox()).y - F.y) < 1,
        );
      } else
        ok(
          "phone: only inside the menu",
          !(await tab.isVisible()) ||
            (await p.locator("#mobile-navigation").boundingBox()).height < 2,
        );
      await openStatus(p);
      ok(
        n + ": no PPT button while hidden",
        (await h.getByRole("link", { name: "PPT Submission" }).count()) === 0,
      );
      const input = p.getByLabel("Team ID", { exact: true }),
        go = p.getByRole("button", { name: "Check Status" }),
        out = p.locator("[id$=status-result]");
      await input.fill("abc");
      await go.click();
      ok(
        n + ": invalid ID explained",
        /Enter your Team ID/.test(await out.innerText()),
      );
      await input.fill("UDB27-T-88888888");
      await go.click();
      await out
        .getByText(
          "Team ID not found. Please check your Team ID and try again.",
        )
        .waitFor();
      ok(n + ": unknown ID", true);
      await input.fill(paid);
      await input.press("Enter");
      await out
        .getByText("Your Round 1 payment has been verified successfully.")
        .waitFor();
      r = await out.innerText();
      ok(
        n + ": approved team shown",
        r.includes("Iron Hackers") &&
          !r.includes(paid) &&
          r.includes("Payment Verified"),
        r,
      );
      await shot(p, "status-" + n);
      await input.fill(waiting);
      await go.click();
      await out.getByText("Wait Watchers").waitFor();
      r = await out.innerText();
      ok(
        n + ": the older answer is gone",
        r.includes("Payment Under Review") && !r.includes("Iron"),
        r,
      );
      // The server that is live before this version answers like this.
      await p.route(/get-registration/, (r) =>
        r.fulfill({
          status: 400,
          headers: { "access-control-allow-origin": "*" },
          contentType: "application/json",
          body: '{"error":"teamId and email are required."}',
        }),
      );
      await go.click();
      await out
        .getByText(
          "Payment status cannot be checked right now. Please try again later.",
        )
        .waitFor();
      ok(
        n + ": a server without this feature gives a plain message",
        !/email/.test(await out.innerText()),
      );
      await p.unroute(/get-registration/);
      ok(n + ": no sideways scrolling", await fits(p));
    }
    await d.goto(U + "/ppt-submission");
    await d.getByText("PPT submission is not available").waitFor();
    ok(
      "hidden: direct link shows a notice, no form",
      (await d.locator("form").count()) === 0,
    );
    // ---- admin
    await a.goto(U + "/admin/login");
    await a.fill("#admin-email", "admin@test.local");
    await a.fill("#admin-password", "password1");
    await a.click("button[type=submit]");
    await a.waitForURL(/\/admin$/);
    await a
      .locator("nav")
      .getByRole("button", { name: "PPT Submissions", exact: true })
      .click();
    const radio = (g, n) =>
        a
          .getByRole("radiogroup", { name: g })
          .getByRole("radio", { name: n, exact: true }),
      accepting = a.getByTestId("ppt-accepting");
    await radio("Submission window", "Open").click();
    await a.getByRole("alert").first().waitFor();
    ok(
      "window needs Google Drive first",
      (await radio("Submission window", "Closed").getAttribute(
        "aria-checked",
      )) === "true",
    );
    await a.getByRole("button", { name: "Create Drive folder" }).click();
    await a.getByRole("link", { name: "Open folder" }).waitFor();
    ok("Drive folder created", true);
    await radio(
      "PPT Submission – Home Page Visibility",
      "Show on Home Page",
    ).click();
    await a
      .getByText("The submission window is closed.")
      .or(accepting.getByText("Teams cannot submit now."))
      .first()
      .waitFor();
    await home(m);
    ok(
      "button appears on the home page",
      (await m.getByRole("link", { name: "PPT Submission" }).count()) >= 1,
    );
    await d.goto(U + "/ppt-submission");
    await d.fill("#ppt-team-id", paid);
    await d.fill("#ppt-email", leader[paid]);
    await d.getByRole("button", { name: "Continue" }).click();
    await d.getByText("You are eligible to submit your PPT.").waitFor();
    ok(
      "closed window: team is checked but gets no upload",
      (await d.locator("#ppt-upload").count()) === 0,
    );
    await radio("Submission window", "Open").click();
    await accepting.getByText("Eligible teams can submit now.").waitFor();
    await a.fill("#ppt-deadline", "2030-01-31T23:59");
    await a.locator("#ppt-deadline + button").click();
    await a.getByText(/Closes by itself on 31 Jan 2030/).waitFor();
    r = (await q("select ppt_submission_deadline d from homepage_feature"))[0]
      .d;
    ok(
      "deadline is India time, wherever the admin is",
      r.toISOString() === "2030-01-31T18:29:00.000Z" &&
        /11:59 pm IST/i.test(await a.locator("main").innerText()),
      r,
    );
    // ---- team
    await m.goto(U + "/ppt-submission");
    await m.fill("#ppt-team-id", waiting);
    await m.getByRole("button", { name: "Continue" }).click();
    const asked = await m
      .getByText("Enter the Team Captain's email.")
      .isVisible();
    await m.fill("#ppt-email", leader[paid]);
    await m.getByRole("button", { name: "Continue" }).click();
    await m
      .getByText("This Team ID and Team Captain email do not match.")
      .waitFor();
    ok(
      "email is required and must be this team's leader's",
      asked && !(await m.locator("#ppt-team-name").count()),
    );
    await shot(m, "email-phone");
    await m.fill("#ppt-email", leader[waiting]);
    await m.getByRole("button", { name: "Continue" }).click();
    await m
      .getByText(
        "PPT submission is unavailable until your payment is approved.",
      )
      .waitFor();
    ok(
      "pending team: reason shown, no upload",
      (await m.locator("#ppt-upload").count()) === 0,
    );
    await shot(m, "pending-phone");
    await m.getByRole("button", { name: "Change team" }).click();
    await m.fill("#ppt-team-id", paid);
    await m.fill("#ppt-email", leader[paid]);
    await m.getByRole("button", { name: "Continue" }).click();
    await m.locator("#ppt-upload").waitFor({ state: "attached" });
    ok(
      "Team Name and Domain filled in and read-only",
      (await m.inputValue("#ppt-team-name")) === "Iron Hackers" &&
        /IoT|Internet/i.test(await m.inputValue("#ppt-domain")) &&
        (await m.locator("input[readonly]").count()) === 3,
    );
    await m.getByRole("button", { name: "Submit PPT" }).click();
    ok(
      "file is required",
      await m.getByText("Choose your PPT file.").isVisible(),
    );
    await m.setInputFiles("#ppt-upload", {
      name: "a.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF"),
    });
    ok(
      "PDF refused at once",
      await m.getByText("Choose a .ppt or .pptx file.").isVisible(),
    );
    await m.setInputFiles("#ppt-upload", {
      name: "fake.pptx",
      mimeType: "application/zip",
      buffer: fs.readFileSync(FILE("letter.docx")),
    });
    await m.getByRole("button", { name: "Submit PPT" }).click();
    await m.getByRole("alert").first().waitFor();
    ok(
      "renamed file refused by the server, reason shown",
      !(await m.getByText("submitted successfully").count()) &&
        !(
          await q("select 1 from ppt_submission_versions where team_id=$1", [
            paid,
          ])
        ).length,
      await m.locator("main").innerText(),
    );
    await m.setInputFiles("#ppt-upload", FILE("deck.pptx"));
    ok("file name shown", await m.getByText(/deck\.pptx \(/).isVisible());
    ok("phone: form fits", await fits(m));
    await shot(m, "form-phone");
    await fetch("http://127.0.0.1:54398/?fault=slow");
    await m.getByRole("button", { name: "Submit PPT" }).evaluate((e) => {
      e.click();
      e.click();
    });
    await m.getByRole("progressbar").waitFor();
    ok(
      "progress shown and button locked",
      await m.getByRole("button", { name: "Submitting…" }).isDisabled(),
    );
    await m.getByText("Your PPT was submitted successfully.").waitFor();
    await fetch("http://127.0.0.1:54398/?fault=");
    ok(
      "success with IST time; double click saved once",
      / IST\./.test(await m.locator("main").innerText()) &&
        (await m.locator("#ppt-upload").count()) === 0 &&
        (
          await q("select 1 from ppt_submission_versions where team_id=$1", [
            paid,
          ])
        ).length === 1,
    );
    await shot(m, "done-phone");
    await d.reload();
    await d.fill("#ppt-team-id", paid);
    await d.fill("#ppt-email", leader[paid]);
    await d.getByRole("button", { name: "Continue" }).click();
    await d.getByText("Your PPT has been received.").waitFor();
    ok(
      "coming back shows the submission",
      (await d.locator("#ppt-upload").count()) === 0,
    );
    await shot(d, "received-desktop");
    // ---- admin list
    await a.getByRole("button", { name: "Refresh" }).click();
    const row = a.getByRole("row").filter({ hasText: paid });
    await row.waitFor();
    r = await row.innerText();
    ok(
      "row: ID, name, domain, file, IST time, status",
      ["Iron Hackers", "deck.pptx", "IST", "Submitted"].every((x) =>
        r.includes(x),
      ),
      r,
    );
    await a.fill("#sub-search", "iron h");
    ok(
      "search by name",
      (await a.locator("table").last().locator("tbody tr").count()) === 1,
    );
    await a.selectOption("#sub-domain", "web");
    ok("domain filter", (await a.getByText("No teams match.").count()) === 1);
    await a.selectOption("#sub-domain", "all");
    await a.fill("#sub-search", waiting);
    await a.selectOption("#sub-status", "payment_not_approved");
    ok(
      "status filter",
      (await a
        .getByRole("row")
        .filter({ hasText: "Wait Watchers" })
        .count()) === 1,
    );
    await a.fill("#sub-search", "");
    await a.selectOption("#sub-status", "received");
    let [dl] = await Promise.all([
      a.waitForEvent("download"),
      row.getByRole("button", { name: "Download" }).click(),
    ]);
    ok(
      "download is the team's exact file",
      dl.suggestedFilename() === `${paid} - deck.pptx` &&
        sha(fs.readFileSync(await dl.path())) ===
          sha(fs.readFileSync(FILE("deck.pptx"))),
      dl.suggestedFilename(),
    );
    [dl] = await Promise.all([
      a.waitForEvent("download"),
      a.getByRole("button", { name: "Export CSV" }).click(),
    ]);
    r = fs.readFileSync(await dl.path(), "utf8");
    ok(
      "CSV has the record",
      r.includes(paid) &&
        r.includes("deck.pptx") &&
        !/file-[0-9a-f]{8}/.test(r),
      r.slice(0, 300),
    );
    await a.evaluate(() => scrollTo(0, 0));
    await shot(a, "admin-top");
    await a
      .locator("#sub-search")
      .evaluate((e) => e.scrollIntoView({ block: "start" }));
    await a.waitForTimeout(300);
    await shot(a, "admin-list");
    ok("admin page fits", await fits(a));
    ok(
      "row actions are not cut off",
      await row.evaluate((e) => {
        const w = e.closest("div");
        return w.scrollWidth <= w.clientWidth;
      }),
    );
    await row.getByRole("button", { name: "Review" }).click();
    const dialog = a.getByRole("dialog");
    await dialog.waitFor();
    await dialog.getByText("deck.pptx").first().waitFor();
    [dl] = await Promise.all([
      a.waitForEvent("download"),
      dialog.getByRole("button", { name: "deck.pptx" }).first().click(),
    ]);
    ok(
      "evaluation opens the Drive file too",
      sha(fs.readFileSync(await dl.path())) ===
        sha(fs.readFileSync(FILE("deck.pptx"))),
    );
    await a.keyboard.press("Escape");
    // ---- replacing, then hiding
    await radio("Allow resubmission", "On").click();
    await a.getByText("Teams can replace their PPT.").waitFor();
    await d.reload();
    await d.fill("#ppt-team-id", paid);
    await d.fill("#ppt-email", leader[paid]);
    await d.getByRole("button", { name: "Continue" }).click();
    await d.setInputFiles("#ppt-upload", FILE("deck.ppt"));
    await d.getByRole("button", { name: "Replace PPT" }).click();
    await d.getByText("Your PPT was submitted successfully.").waitFor();
    await a.getByRole("button", { name: "Refresh" }).click();
    await row.getByRole("button", { name: "1 earlier version" }).click();
    await dialog.getByText("Version 1: deck.pptx").waitFor();
    ok(
      "replaced; admin sees both versions",
      (await dialog.getByText("Version 2: deck.ppt").count()) === 1,
    );
    await a.keyboard.press("Escape");
    await radio(
      "PPT Submission – Home Page Visibility",
      "Hide from Home Page",
    ).click();
    await a.waitForTimeout(800);
    await home(d);
    await m.goto(U + "/ppt-submission");
    await m.getByText("PPT submission is not available").waitFor();
    ok(
      "hidden again: button gone, page closed, PPTs kept",
      (await d.getByRole("link", { name: "PPT Submission" }).count()) === 0 &&
        (
          await q("select 1 from ppt_submission_versions where team_id=$1", [
            paid,
          ])
        ).length === 2,
    );
    const statusWorks = async (p) => {
      await openStatus(p);
      await p.getByLabel("Team ID", { exact: true }).fill(paid);
      await p.getByRole("button", { name: "Check Status" }).click();
      return p
        .getByTestId("status-card")
        .waitFor()
        .then(
          () => true,
          () => false,
        );
    };
    ok(
      "PPT hidden by the admin: Know Your Payment Status still works",
      await statusWorks(d),
    );
    await d.route(/functions\/v1\/public-content/, (r) => r.abort());
    await home(d);
    ok(
      "switches unreachable: no PPT button, Know Your Payment Status still works",
      (await d.getByRole("link", { name: "PPT Submission" }).count()) === 0 &&
        (await statusWorks(d)),
    );
    ok("no page errors", !errs.length, errs);
  } catch (e) {
    console.log("STOP", e.message);
    await shot(a, "x-admin");
    await shot(d, "x-desktop");
    await shot(m, "x-phone");
  }
  await q(
    "update homepage_feature set ppt_submission_visible=false,ppt_submission_open=false,ppt_submission_deadline=null,ppt_resubmission_allowed=false",
  );
  await b.close();
  await pg.end();
})().catch((e) => {
  console.log("STOP", e);
  process.exit(1);
});
