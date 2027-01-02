// A payment correction as the admin, the team and the public see it, on a phone
// and a laptop; and a public website with Round 2 in the home journey only. It closes
// Round 2 payments for a moment. Run after round2-qr.
const fs = require("fs");
const { chromium } = require("playwright");
const { pg, q, ok, fn, reg, summary } = require("../backend/lib");
const U = "http://localhost:5174",
  S = process.env.WORK;
const mails = (to) =>
  fs
    .readFileSync(S + "/mails.jsonl", "utf8")
    .trim()
    .split("\n")
    .map((x) => JSON.parse(x))
    .filter((m) => m.to.includes(to));
const PHONES = ["9000000001", "9000000002"];
const REASON = "The UTR in the form is not the UTR in your screenshot.";
(async () => {
  const email = `corr-browser-${Date.now()}@test.local`;
  await q(
    "with u as (insert into auth.users(email,password) values($1,'password1') returning id) insert into admin_users(user_id,email) select id,$1 from u",
    [email],
  );
  const b = await chromium.launch();
  const errs = [];
  const open = async (width, height = 844) => {
    const p = await (
      await b.newContext({
        viewport: { width, height },
        deviceScaleFactor: 2,
      })
    ).newPage();
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => errs.push("" + e));
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    return p;
  };
  const shot = (p, name) =>
    p.screenshot({ path: `${S}/shots/corr-${name}.png`, fullPage: true });
  const fits = (p) =>
    p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const main = (p) => p.locator("main").innerText();

  // ---- the admin saves the numbers and asks for a correction
  const a = await open(1366, 900);
  const nav = (name) =>
    a.locator("nav").getByRole("button", { name }).first().click();
  await a.goto(U + "/admin/login");
  await a.fill("#admin-email", email);
  await a.fill("#admin-password", "password1");
  await a.click("button[type=submit]");
  await a.waitForURL(/\/admin$/);
  await nav("Settings");
  await a.getByRole("tab", { name: "Payment corrections" }).click();
  await a.getByText("No numbers are saved.").waitFor();
  await a.fill("#correction-phone-1", "123");
  await a.getByRole("button", { name: "Save numbers" }).click();
  await a.getByText("Enter each phone number with 10 digits.").waitFor();
  await a.fill("#correction-phone-1", PHONES[0]);
  await a.fill("#correction-phone-2", PHONES[1]);
  await a.getByRole("button", { name: "Save numbers" }).click();
  await a.getByText("Saved. Teams see these numbers now.").waitFor();
  ok(
    "an admin saves the two numbers",
    (
      await q("select correction_phones c from homepage_feature")
    )[0].c.join() === PHONES.join(),
  );
  await shot(a, "settings");

  const body = reg({ name: "Correction Crew " + Date.now() });
  const id = (await fn("submit-registration", body)).j.teamId;
  const captain = body.members[0].email;

  const status = async (width) => {
    const p = await open(width);
    await p.goto(U + "/payment-status");
    await p.fill("#status-team-id", id);
    await p.getByRole("button", { name: "Check Status" }).click();
    await p.getByTestId("payment-state").waitFor();
    return p;
  };
  /** Nothing that belongs to a correction only. */
  const quiet = async (p) =>
    (await p.getByTestId("correction-notice").count()) === 0 &&
    !/900000000|Correct & Resubmit/.test(await main(p));
  let p = await status(390);
  ok(
    "under review: no numbers, no correction button",
    (await p.getByTestId("payment-state").innerText()) ===
      "Payment Under Review" && (await quiet(p)),
  );

  await nav("Payment Verification");
  await a.getByRole("button", { name: "Refresh", exact: true }).click();
  await a.fill("#pay-search", id);
  await a
    .locator("tr", { hasText: id })
    .getByRole("button", { name: /^Review:/ })
    .click();
  const d = a.getByRole("dialog").first();
  await d.getByRole("tab", { name: "Correction Required" }).click();
  await d.locator("#reason-code").selectOption("Transaction ID not found");
  await d.locator("#reject-reason").fill(REASON);
  await shot(a, "decision");
  await d.getByRole("button", { name: "Request Correction" }).click();
  await a.getByRole("button", { name: "Yes, continue" }).click();
  await d.getByText("The email was sent to " + captain).waitFor();
  const mail = mails(captain)[0];
  ok(
    "the admin sees that the correction email was sent",
    /Payment Correction Required/.test(mail.subject),
  );
  await a.keyboard.press("Escape");

  // ---- the public status page
  for (const [name, width] of [
    ["phone", 320],
    ["laptop", 1366],
  ]) {
    p = await status(width);
    const text = await main(p);
    ok(
      name + ": action needed, exact reason, both numbers, no email address",
      (await p.getByTestId("payment-state").innerText()) ===
        "Corrections Required – Action Needed" &&
        (await p.getByTestId("correction-reason").innerText()) === REASON &&
        (await p
          .getByTestId("correction-phones")
          .locator("a")
          .evaluateAll((l) => l.map((x) => x.getAttribute("href")).join())) ===
          PHONES.map((x) => "tel:" + x).join() &&
        !/@/.test(text) &&
        (await fits(p)),
      text,
    );
    await shot(p, "status-" + name);
  }
  await p.getByRole("link", { name: "Correct & Resubmit Payment" }).click();
  await p.waitForURL(/\/correct-payment\?team=/);
  ok(
    "its button opens the correction page with the Team ID filled in",
    (await p.inputValue("#correct-team-id")) === id,
  );
  await p.fill("#correct-email", "someone@example.com");
  await p.getByRole("button", { name: "Continue" }).click();
  await p.getByText("Registration not found.").waitFor();
  ok(
    "without the Team Captain's email nothing opens",
    (await p.locator("#transactionId").count()) === 0,
  );

  // ---- the emails
  const view = await open(390);
  await view.setContent(mail.html);
  await shot(view, "email-correction");
  ok("the email fits a phone", await fits(view));

  // ---- the link in the email
  const link = mail.html
    .match(/href="([^"]*correct-payment#[^"]+)"/)[1]
    .replace("https://srkrcsi.online", U);
  p = await open(390);
  await p.goto(link.slice(0, -4) + "AAAA");
  await p
    .getByText(/correction link has expired or was already used/)
    .waitFor();
  ok(
    "a changed link asks for Team ID and email instead",
    (await p.locator("#correct-team-id").count()) === 1,
  );
  p = await open(390);
  await p.goto(link);
  await p.getByTestId("correction-reason").waitFor();
  const form = await main(p);
  ok(
    "the real link opens the form at once: reason, Team ID, numbers, old UTR",
    form.includes(REASON) &&
      form.includes(id) &&
      PHONES.every((x) => form.includes(x)) &&
      !/@|Round 2/.test(form) &&
      (await p.inputValue("#transactionId")) === body.payment.transactionId &&
      (await fits(p)),
    form,
  );
  await shot(p, "form-phone");
  const send = p.getByRole("button", { name: "Resubmit Payment" });
  await send.click();
  await p.getByText(/Nothing has changed yet/).waitFor();
  ok("sending it unchanged is explained", true);
  const utr = "66" + String(Date.now()).slice(-10);
  await p.fill("#transactionId", utr);
  await p.setInputFiles("#payment-screenshot", S + "/px.png");
  await send.click();
  await p.getByText("Your correction was sent").waitFor();
  const rows = await q(
    "select p.payment_status s, p.transaction_id u, t.team_id code from payments p join teams t on t.id=p.team_id where t.team_name=$1",
    [body.team.teamName],
  );
  ok(
    "success message; same team and Team ID, one payment, pending again",
    (await p.getByTestId("team-id-large").innerText()) === id &&
      rows.length === 1 &&
      rows[0].s === "under_review" &&
      rows[0].u === utr &&
      rows[0].code === id,
    rows,
  );
  await shot(p, "sent-phone");
  p = await status(390);
  ok(
    "the status page is quiet again",
    (await p.getByTestId("payment-state").innerText()) ===
      "Payment Under Review" && (await quiet(p)),
  );

  // ---- the second check
  await a.getByRole("button", { name: "Refresh", exact: true }).click();
  const row = a.locator("tr", { hasText: id });
  await row.getByText("Corrected by the team").waitFor();
  ok(
    "the queue shows the corrected payment as pending",
    /Pending/.test(await row.innerText()) &&
      (await row.innerText()).includes(utr),
  );
  await row.getByRole("button", { name: /^Review:/ }).click();
  await d.locator("#received-amount").fill("200");
  await d.locator("#received-on").fill(new Date().toISOString().slice(0, 10));
  await d.locator("#receipt-confirmed").check();
  await d.getByRole("button", { name: "Mark as Verified" }).click();
  await a.getByRole("button", { name: "Yes, continue" }).click();
  await d.getByText("The email was sent to " + captain).waitFor();
  p = await status(390);
  const final = mails(captain);
  await view.setContent(final[1].html);
  await shot(view, "email-verified");
  ok(
    "verified: success email, clear status, no numbers, no button",
    (await p.getByTestId("payment-state").innerText()) === "Payment Verified" &&
      (await quiet(p)) &&
      final.length === 2 &&
      /Verified Successfully/.test(final[1].subject),
  );
  await shot(p, "status-verified");

  // ---- Round 2: in public only in the home journey, everything still there for the admin
  await q("update homepage_feature set round2_payment_open=false");
  const found = [];
  p = await open(1366, 900);
  for (const at of [
    ...["/home", "/domains", "/domains/iot", "/first-year", "/important-dates"],
    ...["/register", "/round-2", "/correct-payment", "/sample-ppt", "/tasks"],
    ...["/task-board", "/ppt-submission", "/payment-status", "/privacy-policy"],
  ]) {
    await p.goto(U + at);
    await p.locator("h1").first().waitFor();
    await p.waitForTimeout(600);
    const text =
      (await p.title()) +
      (await p.locator("body").innerText()) +
      (await p.locator("meta[name=description]").getAttribute("content"));
    if (/Round\s?2|second round|₹\s?800|3,?200|4,?800/i.test(text))
      found.push([at, text.match(/.{0,60}(Round\s?2|800).{0,40}/i)?.[0]]);
  }
  ok(
    "Round 2 is in the home journey and on no other public page",
    found.map((x) => x[0]).join() === "/home",
    found,
  );
  await p.goto(U + "/round-2?find=utr");
  await p.waitForURL(/\/correct-payment\?find=utr$/);
  ok("an old Round 2 link leads to the team's own page", true);
  await p.goto(U + "/home");
  await p.locator("#home-journey").scrollIntoViewIfNeeded();
  await p.waitForTimeout(900);
  await p
    .locator("#home-journey")
    .screenshot({ path: S + "/shots/corr-journey.png" });
  await a.keyboard.press("Escape");
  await nav("Settings");
  await a.getByRole("tab", { name: "Round 2 payment" }).click();
  await a.getByRole("button", { name: "Open Round 2 payments" }).click();
  await a.getByText("Round 2 payments are open for selected teams.").waitFor();
  ok("the admin still controls Round 2", true);
  await q("update homepage_feature set correction_phones='{}'");
  ok("no page errors", !errs.length, errs);
  console.log(summary());
  await b.close();
  await pg.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
