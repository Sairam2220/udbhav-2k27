// Payment Verifier: added by an admin, several roles, sign-in, review, emails.
const { chromium } = require("playwright");
const fs = require("fs");
const S = process.env.WORK;
const { Pool } = require("pg");
const db = new Pool({
  host: "127.0.0.1",
  port: 55432,
  user: "postgres",
  database: "udb",
});
let bad = 0;
const ok = (n, c, x) => {
  if (!c) bad++;
  console.log(
    (c ? "PASS " : "FAIL ") +
      n +
      (c ? "" : " -> " + JSON.stringify(x)?.slice(0, 700)),
  );
};
const mails = () =>
  fs
    .readFileSync(S + "/mails.jsonl", "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((x) => JSON.parse(x));
const U = "http://localhost:5174";
(async () => {
  const b = await chromium.launch();
  const errs = [];
  const open = async (w = 1360) => {
    const c = await b.newContext({ viewport: { width: w, height: 900 } });
    const p = await c.newPage();
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => errs.push("PE " + e));
    p.on(
      "console",
      (m) =>
        m.type() === "error" &&
        !/ERR_FAILED/.test(m.text()) &&
        errs.push(m.text()),
    );
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    return p;
  };
  const shot = (p, n, o = {}) =>
    p.screenshot({ path: S + "/shots/" + n + ".png", ...o });
  const nav = async (p, n) => {
    await p.locator("nav").getByRole("button", { name: n }).first().click();
    await p.waitForTimeout(1000);
  };
  const main = (p) => p.locator("main").last().innerText();
  const ve = process.env.VE;
  const a = await open(),
    v = await open();
  try {
    const pay = (
      await db.query(
        "select p.id,t.team_id,t.team_name,m.email from payments p join teams t on t.id=p.team_id join team_members m on m.team_id=t.id and member_number=1 where round=1 and payment_status='under_review' and verification_started_at is null order by p.created_at desc limit 3",
      )
    ).rows;
    const T = pay[0];
    await a.goto(U + "/admin/login");
    await a.fill("#admin-email", "admin@test.local");
    await a.fill("#admin-password", "password1");
    await a.click("button[type=submit]");
    await a.waitForURL(/\/admin$/);
    await nav(a, "Payment Verifiers");
    const addButton = a.getByRole("button", { name: "Add Payment Verifier" });
    const before = mails().length;
    await addButton.click();
    ok("form validates", /Enter the full name/.test(await main(a)));
    await a.fill("#verifier-name", "Keerthi Verma");
    await a.fill("#verifier-email", ve);
    await addButton.click();
    await a.getByText("This email has no sign-in account yet").waitFor();
    ok("a new account needs a password", true);
    await a.fill("#verifier-password", "password1");
    await addButton.click();
    await a.getByText(ve + " added. Share the password").waitFor();
    await a.locator("tr", { hasText: ve }).getByText("Not signed in").waitFor();
    ok("admin adds a verifier", true);
    // The admin adds themselves: same email, second role, no password.
    await a.fill("#verifier-name", "Test Admin");
    await a.fill("#verifier-email", "admin@test.local");
    await addButton.click();
    await a.getByText("with the password they already have").waitFor();
    ok("an email with another role is accepted", true);
    ok("no email was sent", mails().length === before);
    await shot(a, "v-verifiers", { fullPage: true });
    await a.reload();
    const roles = a.locator("aside").getByLabel("Your other roles");
    await roles.getByText("Payment Verifier").click();
    await a.waitForURL(/\/verifier$/);
    await a.getByText("Pending verification").first().waitFor();
    ok("one sign-in opens both dashboards", true);
    await shot(a, "v-roles");
    await a.locator("aside").getByText("Admin", { exact: true }).click();
    await a.waitForURL(/\/admin$/);
    await nav(a, "Payment Verifiers");
    await a
      .getByRole("button", { name: "Remove: " })
      .and(a.locator("tr", { hasText: "admin@test.local" }).locator("button"))
      .click();
    await a
      .locator("[data-confirm]")
      .getByRole("button", { name: "Remove", exact: true })
      .click();
    await a.getByText("is no longer a Payment Verifier").waitFor();
    await a.reload();
    await a.getByRole("heading", { level: 1 }).waitFor();
    await a.waitForTimeout(1000);
    ok("removed: the admin role stays, the link goes", !(await roles.count()));
    await v.goto(U + "/verifier");
    await v.waitForURL(/verifier\/login/);
    ok("dashboard needs sign-in", true);
    await shot(v, "v-login");
    await v.goto(U + "/verifier/set-password");
    await v.getByRole("heading", { name: "Set Your Password" }).waitFor();
    ok(
      "incomplete link explained",
      /not complete/.test(await v.locator("body").innerText()),
    );
    // Any sign-in page leads to the dashboards of the account.
    await v.goto(U + "/task_adder/login");
    await v.fill("#coord-login-email", ve);
    await v.fill("#coord-login-password", "password1");
    await v.click("button[type=submit]");
    await v.getByRole("link", { name: "Payment Verifier" }).click();
    await v.waitForURL(/\/verifier$/);
    await v.waitForTimeout(1500);
    ok("signs in with the password from the admin", true);
    const side = (await v.locator("aside nav").innerText())
      .split("\n")
      .filter((x) => !/^\d+$/.test(x));
    ok(
      "sidebar has only the six pages",
      side.join() ===
        "Overview,Payment Queue,Verified Payments,Rejected Payments,Email History,My Activity",
      side,
    );
    const o = await main(v);
    ok(
      "overview cards",
      [
        "Pending verification",
        "Under review",
        "Verified",
        "Rejected",
        "Payments submitted",
        "Emails to send",
        "Emails sent",
        "Decided today",
      ].every((x) => o.includes(x)) && !/revenue/i.test(o),
      o,
    );
    await shot(v, "v-overview", { fullPage: true });
    await v.goto(U + "/admin");
    await v.waitForTimeout(1200);
    ok(
      "verifier kept out of admin",
      /Admin access required/.test(await v.locator("body").innerText()),
    );
    await v.goto(U + "/task_adder");
    await v.waitForTimeout(1200);
    ok(
      "verifier kept out of lead dashboard",
      /task_adder\/login/.test(v.url()),
      v.url(),
    );
    await v.goto(U + "/verifier#queue");
    await v.waitForTimeout(1500);
    await v.fill("#pay-search", T.team_id);
    const row = v.locator("tr", { hasText: T.team_id }).first();
    const rt = await row.innerText();
    ok(
      "queue row: leader, email, fee, status",
      rt.includes(T.email) &&
        /₹50 × \d Avengers/.test(rt) &&
        /Pending/.test(rt),
      rt,
    );
    ok(
      "no CSV for verifiers",
      (await v.getByRole("button", { name: "CSV" }).count()) === 0,
    );
    await shot(v, "v-queue");
    const n0 = mails().length;
    await row.getByRole("button", { name: /^Review:/ }).click();
    const d = v.getByRole("dialog").first();
    await d.getByRole("heading", { name: "Registered Avengers" }).waitFor();
    const exp = (await d.innerText()).match(/Expected amount\s+₹(\d+)/)[1];
    await d.locator("#received-amount").fill(exp);
    await d.locator("#received-on").fill(new Date().toISOString().slice(0, 10));
    await d.locator("#receipt-confirmed").check();
    await v.waitForTimeout(500);
    await shot(v, "v-review");
    await d.getByRole("button", { name: "Mark as Verified" }).click();
    fs.writeFileSync(S + "/refuse", "1");
    await v.getByRole("button", { name: "Yes, continue" }).click();
    await d.getByText(/The decision is saved, but the team was not/).waitFor();
    fs.rmSync(S + "/refuse");
    await d.getByText(/The last attempt failed/).waitFor();
    ok(
      "verified; a failed email is reported at once",
      mails().length === n0 &&
        /The last attempt failed/.test(await d.innerText()),
    );
    ok(
      "verifier has no override",
      (await d
        .getByRole("button", { name: "Change this decision" })
        .count()) === 0,
    );
    await d.getByRole("button", { name: "Try again" }).click();
    await d.locator("iframe").waitFor();
    await v.waitForTimeout(700);
    const f = await d.frameLocator("iframe").locator("body").innerText();
    ok(
      "preview shows the real email and recipient",
      f.includes(T.team_id) &&
        /Verified/.test(f) &&
        (await d.innerText()).includes("<" + T.email + ">"),
      f.slice(0, 500),
    );
    ok("preview sends nothing", mails().length === n0);
    await d.locator("iframe").scrollIntoViewIfNeeded();
    await shot(v, "v-preview");
    await d.getByRole("button", { name: "Send Email", exact: true }).click();
    await d
      .getByText("Email sent to " + T.email + ".", { exact: true })
      .waitFor();
    const last = mails().pop();
    ok(
      "one email, right person",
      mails().length === n0 + 1 &&
        last.to.includes(T.email) &&
        last.subject.includes(T.team_id),
      last.subject,
    );
    await d.getByRole("button", { name: "Resend…" }).waitFor();
    ok("sent state shown", /email sent to[\s\S]*by /.test(await d.innerText()));
    await d.getByRole("button", { name: "Resend…" }).click();
    await d.getByRole("button", { name: "Resend Email" }).click();
    await d.getByText("Sent 2 times").waitFor();
    ok("resend is explicit", mails().length === n0 + 2);
    await v.waitForTimeout(400);
    await shot(v, "v-sent");
    // failure then retry on another payment
    await v.keyboard.press("Escape");
    const R = pay[1];
    await v.fill("#pay-search", R.team_id);
    await v
      .locator("tr", { hasText: R.team_id })
      .first()
      .getByRole("button", { name: /^Review:/ })
      .click();
    ok(
      "a verifier cannot reject",
      (await d.getByRole("tab", { name: /Reject/ }).count()) === 0,
    );
    await d.getByRole("tab", { name: "Correction Required" }).click();
    await d.locator("#reason-code").selectOption({ index: 1 });
    await d.locator("#reject-reason").fill("Transaction not found");
    await d.getByRole("button", { name: "Request Correction" }).click();
    fs.writeFileSync(S + "/refuse", "1");
    await v.getByRole("button", { name: "Yes, continue" }).click();
    await d.getByRole("button", { name: "Try again" }).click();
    await d.getByRole("button", { name: "Send Email", exact: true }).click();
    await d.getByText(/The email was not sent/).waitFor();
    await d.getByText(/The last attempt failed/).waitFor();
    ok(
      'failure shown, never "Sent"',
      /Failed/.test(await d.innerText()) && mails().length === n0 + 2,
    );
    await shot(v, "v-failed");
    fs.rmSync(S + "/refuse");
    await d.getByRole("button", { name: "Send Email", exact: true }).click();
    await d
      .getByText("Email sent to " + R.email + ".", { exact: true })
      .waitFor();
    ok("retry works", mails().length === n0 + 3);
    await v.keyboard.press("Escape");
    await v.waitForTimeout(600);
    await v.getByRole("tab", { name: /^All/ }).click();
    await v.fill("#pay-search", "");
    const sent = async (x) => {
      await v.selectOption("#pay-email", x);
      return await v.locator("tbody").innerText();
    };
    ok(
      "filter: email sent / not sent",
      (await sent("sent")).includes(T.team_id) &&
        !(await sent("due")).includes(T.team_id + " "),
    );
    await nav(v, "Verified Payments");
    ok("verified page", (await main(v)).includes(T.team_id));
    for (const s of ["under_review", "rejected"])
      await db.query("update payments set payment_status=$2 where id=$1", [
        R.id,
        s,
      ]);
    await v.reload();
    await nav(v, "Rejected Payments");
    await v.getByText(R.team_id).first().waitFor();
    ok(
      "rejected page",
      (await main(v)).includes(R.team_id) &&
        !(await main(v)).includes(T.team_id),
    );
    await nav(v, "Email History");
    const h = await main(v);
    ok(
      "email history",
      h.includes(T.team_id) && /resent/.test(h) && h.includes(ve),
      h.slice(0, 400),
    );
    await shot(v, "v-emails");
    await nav(v, "My Activity");
    const ac = await main(v);
    ok(
      "my activity",
      /Payment approved: UDB27/.test(ac) &&
        /Email resent/.test(ac) &&
        /Email failed/.test(ac) &&
        !/admin@test/.test(ac),
      ac.slice(0, 600),
    );
    await shot(v, "v-activity");
    // admin oversight
    await nav(a, "Payment Verification");
    await a.getByRole("button", { name: "Refresh", exact: true }).click();
    await a.getByRole("tab", { name: /^All/ }).click();
    await a.fill("#pay-search", T.team_id);
    await a.waitForTimeout(800);
    await shot(a, "v-adminq");
    await a
      .locator("tr", { hasText: T.team_id })
      .first()
      .getByRole("button", { name: /^Details:/ })
      .click();
    const ad = a.getByRole("dialog").first();
    await ad.getByText("Decided by").waitFor();
    ok(
      "admin sees who decided",
      (await ad.innerText()).includes(ve + " (Payment Verifier)"),
    );
    await ad.getByRole("button", { name: "Change this decision" }).click();
    ok(
      "reason comes first",
      (await ad
        .getByRole("button", { name: "Reopen for verification" })
        .count()) === 0,
    );
    await ad.locator("#override-reason").fill("Bank shows a refund");
    await shot(a, "v-override");
    await ad
      .locator("#reason-code")
      .selectOption({ index: 1 })
      .catch(() => {});
    ok(
      "cannot repeat the same decision",
      (await ad.getByRole("tab", { name: "Verified" }).count()) === 0,
    );
    await ad.locator("#reject-reason").fill("Refunded by the bank");
    await ad.getByRole("button", { name: "Request Correction" }).click();
    await a.getByRole("button", { name: "Yes, continue" }).click();
    await ad.getByText(/sent back for correction/).waitFor();
    await ad.getByText("Decision reopened by an admin").waitFor();
    const at = await ad.innerText();
    ok(
      "override saved with reason in history",
      at.includes("Bank shows a refund") &&
        at.includes("Decision reopened by an admin"),
      at.slice(-900),
    );
    await ad.getByRole("button", { name: "Change this decision" }).click();
    await ad.locator("#override-reason").fill("Look again");
    await ad.getByRole("button", { name: "Reopen for verification" }).click();
    await a.getByRole("button", { name: "Reopen", exact: true }).click();
    await ad.getByText("the payment is open again").waitFor();
    ok("admin reopens", true);
    await a.keyboard.press("Escape");
    await nav(a, "Payment Verifiers");
    const vr = a.locator("tr", { hasText: ve });
    await vr.getByRole("button", { name: /^History/ }).click();
    await a
      .getByRole("dialog")
      .getByText("Payment approved: UDB27")
      .first()
      .waitFor();
    ok("admin opens verifier history", true);
    await a.keyboard.press("Escape");
    await shot(a, "v-verifiers2");
    await vr.getByRole("button", { name: /^Deactivate/ }).click();
    await a
      .getByRole("button", { name: "Deactivate", exact: true })
      .last()
      .click();
    await vr.getByText("Deactivated").waitFor();
    await v.reload();
    await v.waitForURL(/verifier\/login/);
    ok("deactivated verifier is out at once", true);
    await v.waitForTimeout(500);
    await shot(v, "v-blocked");
    await vr.getByRole("button", { name: /^Activate/ }).click();
    await a
      .getByRole("button", { name: "Activate", exact: true })
      .last()
      .click();
    await vr.getByText("Active", { exact: true }).waitFor();
    ok("activated again", true);
    await nav(a, "Analytics");
    await a.waitForTimeout(1500);
    await a.selectOption("#an-verifier", ve);
    await a.waitForTimeout(1500);
    ok(
      "analytics: reviewer filter",
      (await main(a)).includes("Payment reviewers"),
    );
    await shot(a, "v-analytics", { fullPage: true });
    await nav(a, "Settings");
    await shot(a, "v-perms");
  } catch (e) {
    bad++;
    console.log("STOP", String(e).slice(0, 500));
    await a.screenshot({ path: S + "/shots/fail-a.png" });
    await v.screenshot({ path: S + "/shots/fail-v.png" });
  }
  console.log("errors", errs);
  console.log(bad ? "FAILED " + bad : "ALL PASS");
  await db.end();
  await b.close();
})();
