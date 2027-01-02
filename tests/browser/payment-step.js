// The payment step and the screen after it: QR code with the amount, the two
// WhatsApp groups, the texts that were removed, nothing promised too early.
const path = require("path");
const { chromium } = require("playwright");
const { pg, q, ok, summary } = require("../backend/lib");
const { encode } = require(path.join(process.env.ROOT, "node_modules/uqr"));
const U = "http://localhost:5174";
const GONE =
  /Already registered|Find your Team ID|12-digit UTR|max 5 MB|stored privately|does not confirm|confirmed only after|verified by the organisers/i;
/** The same drawing the page makes, from an independent copy of the link. */
const drawing = (amount, teamId) => {
  const { data } = encode(
    `upi://pay?pa=test-only@example&pn=Test%20Only&mc=0000&mode=02&purpose=00&am=${amount}.00&cu=INR&tn=${teamId}`,
    { ecc: "M", border: 4 },
  );
  return data
    .flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : "")))
    .join("");
};
(async () => {
  const k = String(Date.now()).slice(-7);
  const b = await chromium.launch();
  const errs = [];
  const payment = async (size, width) => {
    const p = await (
      await b.newContext({ viewport: { width, height: 844 } })
    ).newPage();
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => errs.push("" + e));
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    const next = () => p.getByRole("button", { name: "Continue" }).click();
    await p.goto(U + "/register");
    const first = await p.locator("main").innerText();
    await p.fill("#teamName", `Pay ${size} ${k}`);
    await p.getByRole("button", { name: size + " Avengers" }).click();
    await p.getByText("Reserved", { exact: true }).waitFor();
    await next();
    for (let m = 1; m <= size; m++) {
      await p.locator(`#m${m}-fullName`).waitFor();
      await p.fill(`#m${m}-fullName`, "Student " + "ABCDEF"[m - 1]);
      await p.selectOption(`#m${m}-year`, "2nd Year");
      await p.selectOption(`#m${m}-branch`, "IT");
      await p.fill(`#m${m}-regno`, `PS${size}${m}${k}`);
      await p.fill(`#m${m}-email`, `ps${size}${m}.${k}@example.com`);
      await p
        .locator(`[data-member="${m}"]`)
        .getByRole("button", { name: "SRKR" })
        .click();
      if (m === 1) {
        await p.fill("#m1-whatsapp", "9876543210");
        await p.fill("#m1-alternate", "9876543211");
        await next();
      }
    }
    await next();
    await p.locator("button[aria-pressed]", { hasText: "Cyber" }).click();
    await p.locator("#problemStatementId").selectOption({ index: 1 });
    await next();
    await p.getByTestId("payment-qr").waitFor();
    return { p, next, first };
  };
  const teamIdOn = async (p) =>
    (await p.locator("main").innerText()).match(/UDB27-T-\d+/)[0];

  for (const [size, width] of [
    [4, 320],
    [5, 1366],
    [6, 390],
  ]) {
    const { p, next, first } = await payment(size, width);
    const id = await teamIdOn(p);
    const qr = p.getByTestId("payment-qr");
    ok(
      `${size} Avengers: the code asks for ₹${size * 50} for ${id.replace(/\d+$/, "…")}`,
      (await qr.locator("path").getAttribute("d")) === drawing(size * 50, id) &&
        (await p.getByTestId("payment-total").innerText()) === `₹${size * 50}`,
    );
    const box = await qr.boundingBox();
    ok(
      `${width}px: large enough to scan, fits the page`,
      box.width >= 220 &&
        box.x >= 0 &&
        box.x + box.width <= width &&
        (await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        )),
      box,
    );
    await qr.scrollIntoViewIfNeeded();
    await p.screenshot({ path: process.env.WORK + `/shots/qr-${width}.png` });
    await p.screenshot({
      path: process.env.WORK + `/shots/pay-${width}.png`,
      fullPage: true,
    });
    if (size === 5)
      await p
        .getByTestId("whatsapp-groups")
        .screenshot({ path: process.env.WORK + "/shots/note-laptop.png" });
    if (size !== 4) continue;
    // The WhatsApp note is checked below; it may speak of the organisers.
    const text = (await p.locator("main").innerText()).replace(
      await p.getByTestId("whatsapp-notice").innerText(),
      "",
    );
    ok(
      "fees shown, removed texts and account details are not",
      !/Round 2|₹800/.test(first + text) &&
        /Round 1 Payment QR/.test(text) &&
        !GONE.test(first + text) &&
        !/test-only@|Test Only/.test(text),
      text.match(GONE),
    );
    const box4 = p.getByTestId("whatsapp-groups");
    const groups = box4.locator("section");
    const notice = p.getByTestId("whatsapp-notice");
    ok(
      "two WhatsApp groups: a set link opens it, a missing one says so",
      (await groups.count()) === 2 &&
        (await box4
          .locator('[data-group="captains"] a')
          .getAttribute("href")) === "https://chat.whatsapp.com/TESTLEADERS" &&
        /For Team Captains/.test(await groups.nth(0).innerText()) &&
        /For all Avengers/.test(await groups.nth(1).innerText()) &&
        (await box4.locator('[data-group="avengers"] a').count()) === 0 &&
        /Link coming soon/.test(
          await box4.locator('[data-group="avengers"]').innerText(),
        ),
    );
    const at = async (l) => (await l.boundingBox()).y;
    ok(
      "the payment note stands above both groups, their buttons inside them",
      (await notice.innerText()) ===
        "After your payment is successfully verified by the organisers, your request to join the respective WhatsApp group will be accepted. Please wait until your payment verification is complete." &&
        (await at(notice)) < (await at(groups.nth(0))) &&
        (await at(groups.nth(0))) < (await at(groups.nth(1))) &&
        (await groups.nth(0).locator("a").count()) === 1,
    );
    await notice.scrollIntoViewIfNeeded();
    await box4.screenshot({ path: process.env.WORK + "/shots/note-phone.png" });

    // ---- submit: first a failure, then it is saved
    await p.fill("#transactionId", "60120" + k);
    await p.setInputFiles("#payment-screenshot", {
      name: "a.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        "base64",
      ),
    });
    await next();
    const send = p.getByRole("button", { name: /Confirm & Submit/ });
    await send.waitFor();
    const card = p.getByTestId("team-id-card");
    ok(
      "before submitting: the Team ID stands out and says to save it",
      (await p.getByTestId("team-id-large").innerText()) === id &&
        /Save it for future use/.test(await card.innerText()) &&
        parseFloat(
          await p
            .getByTestId("team-id-large")
            .evaluate((e) => getComputedStyle(e).fontSize),
        ) >= 20,
    );
    await p
      .context()
      .grantPermissions(["clipboard-read", "clipboard-write"], { origin: U });
    await p.screenshot({ path: process.env.WORK + "/shots/id-review.png" });
    await p.route(/submit-registration/, (r) => r.abort());
    await send.click();
    await p.getByText("Could not submit registration").waitFor();
    ok(
      "not saved: no success message",
      (await p.getByText("submitted successfully").count()) === 0,
    );
    await p.unroute(/submit-registration/);
    await send.click();
    await p.getByText("Registration submitted successfully!").waitFor();
    const done = await p.locator("main").innerText();
    ok(
      "saved: pending, not confirmed, no WhatsApp note",
      /Under Review/.test(done) &&
        !/Payment Approved|Registration Confirmed|payment is approved/i.test(
          done,
        ) &&
        !GONE.test(done) &&
        !/request to join/.test(done) &&
        (await p.getByTestId("whatsapp-groups").count()) === 1,
      done.slice(0, 500),
    );
    await p.waitForTimeout(1500);
    const message = await p.locator("#submitted").boundingBox();
    ok(
      "the message is on the screen without scrolling",
      message.y >= 60 && message.y < 400,
      message,
    );
    ok(
      "the Team ID stays on one line",
      await p.getByTestId("team-id-large").evaluate((e) => e.offsetHeight < 50),
    );
    await p.getByRole("button", { name: "Copy Team ID" }).click();
    await p.getByRole("button", { name: "Copied" }).waitFor();
    ok(
      "after submitting: Team ID, Team Name and a working copy button",
      (await p.getByTestId("team-id-large").innerText()) === id &&
        /Team Name: Pay 4/.test(await card.innerText()) &&
        /Save it for future use/.test(await card.innerText()) &&
        (await p.evaluate(() => navigator.clipboard.readText())) === id,
      await card.innerText(),
    );
    ok(
      "one registration",
      (await q("select 1 from teams where team_id=$1", [id])).length === 1,
    );
    await p.screenshot({ path: process.env.WORK + "/shots/pay-done.png" });
    await p.getByRole("link", { name: "Know Your Status" }).click();
    await p.waitForURL(/\/payment-status$/);
    ok("its button opens Know Your Status", true);
  }
  ok("no script errors", !errs.length, errs);
  console.log(summary());
  await b.close();
  await pg.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
