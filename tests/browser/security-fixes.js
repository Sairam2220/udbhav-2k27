// C3, H1 and H6 as a visitor sees them, and CAPTCHA off.
const { chromium } = require("playwright");
const { Pool } = require("pg");
const pg = new Pool({
  host: "127.0.0.1",
  port: 55432,
  user: "postgres",
  database: "udb",
});
const U = "http://localhost:5174",
  S = process.env.WORK;
let bad = 0,
  good = 0;
const ok = (n, c, x) => {
  c ? good++ : bad++;
  console.log(
    (c ? "PASS " : "FAIL ") +
      n +
      (c ? "" : " -> " + JSON.stringify(x)?.slice(0, 400)),
  );
};
(async () => {
  const b = await chromium.launch();
  const k = String(Date.now() % 1e7).padStart(7, "0");
  const errs = [];
  const page = async (w = 1300, h = 900) => {
    const p = await (
      await b.newContext({ viewport: { width: w, height: h } })
    ).newPage();
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => errs.push("" + e));
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    return p;
  };
  const txt = async (p) =>
    (await p.locator("main").innerText()).replace(/\s+/g, " ");
  const fits = (p) =>
    p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const p = await page(390, 844);
  const next = () => p.getByRole("button", { name: "Continue" }).click();
  const em = `u1.${k}@example.com`,
    utr = "41230" + k;
  await p.goto(U + "/register");
  ok(
    "register page has no Team ID recovery link",
    (await p.getByText(/Already registered|Find your Team ID/).count()) === 0,
  );
  await p.screenshot({ path: S + "/shots/fx-reg.png" });
  await p.fill("#teamName", "Fix " + k);
  await p.getByRole("button", { name: "4 Avengers" }).click();
  await p.getByText("Reserved", { exact: true }).waitFor();
  await next();
  const m = async (n) => {
    const q = `#m${n}`;
    await p.fill(q + "-fullName", "Fix Person " + n);
    await p.selectOption(q + "-year", "2nd Year");
    await p.selectOption(q + "-branch", "IT");
    await p.fill(q + "-regno", `F${k}${n}`);
    await p.fill(q + "-email", `u${n}.${k}@example.com`);
    await p
      .locator(`[data-member="${n}"]`)
      .getByRole("button", { name: "SRKR" })
      .click();
  };
  await m(1);
  await p.fill("#m1-whatsapp", "9876543210");
  await p.fill("#m1-alternate", "9876543211");
  await next();
  for (const n of [2, 3, 4]) await m(n);
  await next();
  await p.locator("button[aria-pressed]", { hasText: "Cyber" }).click();
  await p.locator("#problemStatementId").selectOption({ index: 1 });
  await next();
  await p.fill("#transactionId", "my payment done");
  await p.setInputFiles("#payment-screenshot", S + "/px.png");
  await next();
  ok(
    "weak UTR stopped in the form",
    (await p
      .getByText("Enter the UTR of your payment (12 digits for UPI).")
      .count()) === 1,
  );
  await p.screenshot({ path: S + "/shots/fx-pay.png", fullPage: true });
  await p.fill("#transactionId", utr.replace(/(\d{4})(?=\d)/g, "$1 "));
  await next();
  const go = () => p.getByRole("button", { name: /Confirm & Submit/ }).click();
  await p.route(/submit-registration/, async (r) => {
    await r.fetch();
    await r.abort();
  });
  await go();
  await p.getByRole("alert").first().waitFor();
  const a = await p.getByRole("alert").first().innerText();
  ok(
    "lost answer: plain message",
    /Could not reach the server/.test(a) && !/Edge Function/.test(a),
    a,
  );
  await p.unroute(/submit-registration/);
  await go();
  await p.getByText("Registration Submitted").waitFor();
  const id = await p.getByTestId("team-id-large").innerText();
  const rows = (
    await pg.query(
      "select t.team_id from payments p join teams t on t.id=p.team_id where p.transaction_id=$1",
      [utr],
    )
  ).rows;
  ok(
    "retry shows the saved Team ID, one team saved",
    !!id && rows.length === 1 && rows[0].team_id === id,
    [id, rows],
  );
  await pg.query(
    "update payments set payment_status='correction_requested',rejection_reason='Blurred' where transaction_id=$1",
    [utr],
  );
  await p.reload();
  await p.getByTestId("team-id-large").getByText(id).waitFor();
  await p.getByTestId("correction-reason").getByText("Blurred").waitFor();
  let t = await txt(p);
  ok(
    "reload keeps the Team ID and shows the live status",
    /Corrections Required – Action Needed/.test(t) &&
      !/AVENGER-2/.test(t) &&
      t.includes("Fix " + k),
    t.slice(0, 500),
  );
  ok("no sideways scroll", await fits(p));
  await p.screenshot({ path: S + "/shots/fx-reload.png", fullPage: true });
  await pg.query(
    "update payments set payment_status='under_review',rejection_reason=null where transaction_id=$1",
    [utr],
  );
  await p.getByRole("button", { name: "Register another team" }).click();
  await p.locator("#teamName").waitFor();
  ok(
    "another team starts with an empty form",
    (await p.inputValue("#teamName")) === "" && !(await txt(p)).includes(id),
  );
  await p.goto(U + "/correct-payment");
  await p.getByRole("button", { name: "Lost your Team ID?" }).click();
  await p.locator("#paid-utr").waitFor();
  await p.getByRole("button", { name: "Continue" }).click();
  ok(
    "recovery form asks for both fields",
    (await p.getByText("Enter the UTR of your payment.").count()) === 1,
  );
  await p.fill("#paid-utr", utr);
  await p.fill("#correct-email", "wrong@example.com");
  await p.getByRole("button", { name: "Continue" }).click();
  await p.getByText("Registration not found.").waitFor();
  ok("wrong email finds nothing", !(await txt(p)).includes(id));
  await p.screenshot({ path: S + "/shots/fx-find.png" });
  await p.fill("#correct-email", em);
  await p.getByRole("button", { name: "Continue" }).click();
  await p.getByText(id).waitFor();
  t = await txt(p);
  ok(
    "recovery shows Team ID; Round 1 still being checked",
    /Under Review[\s\S]*No correction is needed/.test(t) &&
      (await p.locator("#transactionId").count()) === 0,
    t,
  );
  ok("no sideways scroll there", await fits(p));
  await p.screenshot({ path: S + "/shots/fx-found.png" });
  await p.getByRole("button", { name: "Change team" }).click();
  await p.getByRole("button", { name: "I know my Team ID" }).click();
  await p.locator("#correct-team-id").waitFor();
  ok(
    "switch back to Team ID",
    (await p.locator("#correct-team-id").count()) === 1 &&
      /\/correct-payment$/.test(p.url()),
  );
  // admin: reversed Round 1 under an approved Round 2
  const tid = (await pg.query("select id from teams where team_id=$1", [id]))
    .rows[0].id;
  const adm = (
    await pg.query("select id from auth.users where email='admin@test.local'")
  ).rows[0].id;
  const day = "(now() at time zone 'Asia/Kolkata')::date";
  const pid = async (n) =>
    (
      await pg.query("select id from payments where team_id=$1 and round=$2", [
        tid,
        n,
      ])
    ).rows[0].id;
  await pg.query(
    `select decide_payment($1,'approved',$2,'admin@test.local',null,null,200,${day})`,
    [await pid(1), adm],
  );
  await pg.query("update teams set shortlisted_at=now() where id=$1", [tid]);
  await p.goto(U + "/round-2");
  await p.fill("#round2-team-id", id);
  await p.fill("#round2-email", em);
  await p.getByRole("button", { name: "Find My Team" }).click();
  await p.getByText(/not on the Round 2 shortlist/).waitFor();
  ok(
    "selected but not evaluated: no payment form",
    (await p.locator("#transactionId").count()) === 0,
  );
  await p.getByRole("button", { name: "Change team" }).click();
  await pg.query(
    "insert into ppt_submissions(team_id,external_url,evaluation_status,score,recommended) values($1,'https://x.example','completed',80,true)",
    [tid],
  );
  const find = async () => {
    await p.locator("#round2-team-id").waitFor();
    await p.fill("#round2-team-id", id);
    await p.fill("#round2-email", em);
    await p.getByRole("button", { name: "Find My Team" }).click();
    await p.getByText(id).waitFor();
  };
  await find();
  ok(
    "confirmed and shortlisted: ₹3,200 form opens",
    (await p.getByTestId("round2-total").innerText()) === "₹3,200" &&
      (await p.getByTestId("payment-qr").getAttribute("aria-label")) ===
        "UDBHAV 2K27 Round 2 payment QR code for ₹3200",
  );
  await p.fill("#transactionId", "SBIN3221" + k + "1");
  await p.setInputFiles("#payment-screenshot", S + "/px.png");
  await p.getByRole("button", { name: "Submit Round 2 Payment" }).click();
  await p.getByText(/Round 2 payment of ₹3,200/).waitFor();
  ok("Round 2 submitted with a NEFT reference", true);
  await pg
    .query(
      "insert into sample_ppt(title,file_name,file_path,status) values('Deck','deck.pptx','none/x.pptx','published')",
    )
    .catch((e) => console.log("seed", e.message));
  const w = await page();
  await w.goto(U + "/sample-ppt");
  await w.waitForTimeout(1500);
  ok(
    "/sample-ppt empty while hidden",
    (await w.getByRole("button", { name: /Download/ }).count()) === 0,
    await txt(w),
  );
  await w.goto(U + "/register");
  await w.waitForTimeout(500);
  ok(
    "human check absent while not configured",
    (await w.getByTestId("human-check").count()) === 0 &&
      (await w.evaluate(
        () => !document.querySelector("script[src*=turnstile]"),
      )),
  );
  ok("no page errors", errs.length === 0, errs);
  await b.close();
  console.log(good + " passed, " + bad + " failed");
  process.exit();
})().catch((e) => {
  console.log("STOP", e.message.slice(0, 600));
  process.exit(1);
});
