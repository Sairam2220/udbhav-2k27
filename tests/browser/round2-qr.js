// The Round 2 QR code: its own account, the exact fee of the team, the same
// amount the server saves, and never anything of the Round 1 code.
const { chromium } = require("playwright");
const { pg, q, ok, summary } = require("../backend/lib");
const U = "http://localhost:5174",
  S = process.env.WORK;
(async () => {
  const { encode } = await import("uqr");
  const drawing = (round, amount, id) =>
    encode(
      (round === 1
        ? "upi://pay?pa=test-only@example&pn=Test%20Only"
        : "upi://pay?pa=round2-only@example&pn=Round%20Two") +
        `&mc=0000&mode=02&purpose=00&am=${amount}.00&cu=INR&tn=${id}` +
        (round === 2 ? "%20Round%202" : ""),
      { ecc: "M", border: 4 },
    )
      .data.flatMap((row, y) =>
        row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : "")),
      )
      .join("");
  const k = String(Date.now()).slice(-7);
  const [{ id: admin }] = await q(
    "insert into auth.users(email) values($1) returning id",
    [`r2qr-${k}@test.local`],
  );
  await q("insert into admin_users(user_id,email) values($1,$2)", [
    admin,
    `r2qr-${k}@test.local`,
  ]);
  /** A team with a payment for Round 1; selected for Round 2 when asked. */
  const team = async (size, selected, n = 0) => {
    const code = "UDB27-T-" + (9000 + size + (selected ? 0 : 50) + n * 100),
      tag = `${size}${selected ? "s" : "c"}${n || ""}`,
      email = `r2qr${tag}1.${k}@example.com`;
    const [{ id }] = await q(
      "insert into teams(team_id,team_name,team_size,domain_id,problem_statement_id) values($1,$2,$3,'aiml','UDB27-AIML-001') returning id",
      [code, `QR ${tag} ${k}`, size],
    );
    await q(
      `insert into team_members(team_id,member_number,full_name,year_of_study,branch,registration_number,email,college_type,whatsapp_mobile_number,alternate_mobile_number)
       select $1,i,'Student','2nd Year','IT','QR${tag}'||i||'${k}','r2qr${tag}'||i||'.${k}@example.com','SRKR',case when i=1 then '9876543210' end,case when i=1 then '9876543211' end
       from generate_series(1,$2::int) i`,
      [id, size],
    );
    const [p] = await q(
      "insert into payments(team_id,transaction_id,screenshot_path,amount,payment_status) values($1,$2,'s.png',$3,'under_review') returning id",
      [id, `61${size}${selected ? 1 : 2}${k}${n}`, size * 50],
    );
    if (!selected) {
      await q(
        "select * from decide_payment($1,'correction_requested',$2,'a@test.local','Wrong screenshot','Other')",
        [p.id, admin],
      );
      return { id, code, email };
    }
    await q(
      "select * from decide_payment($1,'approved',$2,'a@test.local',null,null,$3,current_date)",
      [p.id, admin, size * 50],
    );
    await q(
      "insert into ppt_submissions(team_id,external_url,evaluation_status,score,recommended) values($1,'https://x.example','completed',80,true)",
      [id],
    );
    await q("update teams set shortlisted_at=now() where id=$1", [id]);
    return { id, code, email };
  };
  const b = await chromium.launch();
  const errs = [];
  const open = async (width, height = 844) => {
    const p = await (
      await b.newContext({ viewport: { width, height } })
    ).newPage();
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => errs.push("" + e));
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    return p;
  };
  // While Round 2 is closed, /round-2 leads to the page for corrections.
  const find = async (p, t) => {
    await p.locator("#round2-team-id, #correct-team-id").fill(t.code);
    await p.locator("#round2-email, #correct-email").fill(t.email);
    await p.getByRole("button", { name: /Find My Team|Continue/ }).click();
    await p.getByText(t.code).waitFor();
  };
  const form = async (t, width) => {
    const p = await open(width);
    await p.goto(U + "/round-2");
    await find(p, t);
    await p.locator("#transactionId").waitFor();
    return p;
  };
  const code = (p) =>
    p.getByTestId("payment-qr").locator("path").getAttribute("d");

  for (const [size, width, shown] of [
    [4, 390, "₹3,200"],
    [5, 1366, "₹4,000"],
    [6, 320, "₹4,800"],
  ]) {
    const t = await team(size, true),
      p = await form(t, width);
    const drawn = await code(p);
    const text = await p.locator("main").innerText();
    await p.getByTestId("payment-qr").scrollIntoViewIfNeeded();
    await p.screenshot({ path: S + `/shots/r2qr-${width}.png` });
    await p.fill("#transactionId", `62${size}${k}11`);
    await p.setInputFiles("#payment-screenshot", S + "/px.png");
    await p.getByRole("button", { name: "Submit Round 2 Payment" }).click();
    await p.getByText(`Round 2 payment of ${shown}`).waitFor();
    const [saved] = await q(
      "select amount::int a from payments where team_id=$1 and round=2",
      [t.id],
    );
    ok(
      `${size} Avengers: labelled Round 2, asks for ${shown}, the server saves the same`,
      drawn === drawing(2, size * 800, t.code) &&
        /Round 2 Payment QR/.test(text) &&
        !/Round 1 Payment QR/.test(text) &&
        text.includes(shown) &&
        saved.a === size * 800,
      [saved, text.slice(0, 300)],
    );
    ok(
      `${width}px: the page is not wider than the screen`,
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }

  // ---- closed in the Admin Panel: the website shows nothing of it
  await q("update auth.users set password='password1' where id=$1", [admin]);
  const a = await open(1366, 900);
  await a.goto(U + "/admin/login");
  await a.fill("#admin-email", `r2qr-${k}@test.local`);
  await a.fill("#admin-password", "password1");
  await a.click("button[type=submit]");
  await a.waitForURL(/\/admin$/);
  await a
    .locator("nav")
    .getByRole("button", { name: "Settings" })
    .first()
    .click();
  await a.getByRole("tab", { name: "Round 2 payment" }).click();
  const previews = [];
  for (const size of [4, 5, 6]) {
    await a.getByRole("radio", { name: `${size} Avengers` }).click();
    previews.push((await code(a)) === drawing(2, size * 800, "UDBHAV%202K27"));
  }
  ok("admin preview: the exact code for 4, 5 and 6", previews.every(Boolean));
  await a.getByRole("button", { name: "Close Round 2 payments" }).click();
  await a.getByText(/closed and hidden from the website/).waitFor();
  await a.screenshot({ path: S + "/shots/r2-admin.png", fullPage: true });
  const selected = await team(6, true, 1);
  const p = await open(390);
  await p.goto(U + "/round-2");
  await p.waitForLoadState("networkidle");
  let text = (await p.title()) + (await p.locator("main").innerText());
  await find(p, selected);
  text += await p.locator("main").innerText();
  await p.screenshot({ path: S + "/shots/r2-closed.png" });
  ok(
    "closed: a selected team sees no Round 2 payment, code or form",
    !/Round 2|₹800/.test(text) &&
      /No correction is needed/.test(text) &&
      (await p.getByTestId("payment-qr").count()) === 0 &&
      (await p.locator("#transactionId").count()) === 0,
    text,
  );
  const t = await team(5, false);
  const r1 = await form(t, 390);
  await r1.getByText("Do you need to pay again?").click();
  ok(
    "closed: a Round 1 correction still works, with the Round 1 code",
    (await code(r1)) === drawing(1, 250, t.code) &&
      /Round 1 Payment QR/.test(await r1.locator("main").innerText()),
  );

  await a.fill("#round2-upi-id", "");
  await a.getByRole("button", { name: "Open Round 2 payments" }).click();
  await a.getByText(/before you open Round 2 payments/).waitFor();
  ok("it cannot be opened without an account", true);
  await a.fill("#round2-upi-id", "round2-only@example");
  await a.getByRole("button", { name: "Open Round 2 payments" }).click();
  await a.getByText("Round 2 payments are open for selected teams.").waitFor();
  const again = await form(selected, 390);
  ok(
    "opened again: the team can pay",
    (await code(again)) === drawing(2, 4800, selected.code),
  );
  ok("no page errors", !errs.length, errs);
  console.log(summary());
  await b.close();
  await pg.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
