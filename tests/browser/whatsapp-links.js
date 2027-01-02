// The admin edits the WhatsApp links; the registration page follows without a
// new build. Run after payment-step.
const { chromium } = require("playwright");
const { pg, q, ok, summary } = require("../backend/lib");
const U = "http://localhost:5174";
const one = "https://chat.whatsapp.com/AbCdEfGhIjKlMnOpQrStUv",
  two = "https://chat.whatsapp.com/ZyXwVuTsRqPoNmLkJiHgFe";
(async () => {
  const email = `wa-browser-${Date.now()}@test.local`;
  await q(
    "with u as (insert into auth.users(email,password) values($1,'password1') returning id) insert into admin_users(user_id,email) select id,$1 from u",
    [email],
  );
  const b = await chromium.launch();
  const errs = [];
  const open = async (width, height) => {
    const p = await (
      await b.newContext({ viewport: { width, height } })
    ).newPage();
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => errs.push("" + e));
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    return p;
  };
  const a = await open(1366, 800);
  await a.goto(U + "/admin/login");
  await a.fill("#admin-email", email);
  await a.fill("#admin-password", "password1");
  await a.click("button[type=submit]");
  await a.waitForURL(/\/admin$/);
  await a
    .locator("nav")
    .getByRole("button", { name: "Settings" })
    .first()
    .click();
  await a.getByRole("tab", { name: "WhatsApp groups" }).click();
  const captains = a.getByLabel("Avengers Command Center (For Team Captains)"),
    avengers = a.getByLabel("Avengers Assemble (For all Avengers)"),
    save = a.getByRole("button", { name: "Save links" });
  await captains.waitFor();
  ok(
    "never saved: the form shows the links of the build settings",
    (await captains.inputValue()) === "https://chat.whatsapp.com/TESTLEADERS" &&
      (await avengers.inputValue()) === "",
  );
  await captains.fill("https://example.com/group");
  await save.click();
  await a.getByText(/enter a WhatsApp invite link/).waitFor();
  ok("a wrong link gets a clear error", true);
  await captains.fill(one);
  await avengers.fill(two);
  await save.click();
  await a.getByText("Saved. Visitors see the links now.").waitFor();
  await a.getByText(/^Last saved/).waitFor();
  ok("saved", true);

  // ---- a team that has registered sees the groups on its page
  const [team] = await q(
    "select t.team_id, t.team_name, t.team_size, m.email from teams t join team_members m on m.team_id=t.id and m.member_number=1 join payments p on p.team_id=t.id and p.payment_status='under_review' order by t.created_at desc limit 1",
  );
  for (const [n, width, height] of [
    ["laptop", 1366, 768],
    ["phone", 390, 844],
  ]) {
    const v = await open(width, height);
    await v.addInitScript(
      ([key, value]) => sessionStorage.setItem(key, value),
      [
        "udbhav2k27.registration.submitted",
        JSON.stringify({
          teamId: team.team_id,
          email: team.email,
          teamName: team.team_name,
          teamSize: team.team_size,
        }),
      ],
    );
    // Nothing leaves this computer: WhatsApp is answered here.
    await v
      .context()
      .route(/chat\.whatsapp\.com/, (r) =>
        r.fulfill({ contentType: "text/html", body: "group" }),
      );
    await v.goto(U + "/register");
    const links = v
      .getByTestId("whatsapp-groups")
      .getByRole("link", { name: "Join WhatsApp Group" });
    await links.nth(1).waitFor();
    const opened = [];
    for (const i of [0, 1]) {
      const [tab] = await Promise.all([
        v.context().waitForEvent("page"),
        links.nth(i).click(),
      ]);
      await tab.waitForURL(/chat\.whatsapp\.com/);
      opened.push(tab.url());
      await tab.close();
    }
    ok(
      n + ": each button opens its own group",
      opened[0] === one && opened[1] === two,
      opened,
    );
    ok(
      n + ": the address itself is not written on the page",
      !/whatsapp\.com/.test(await v.locator("body").innerText()),
    );
    await v.getByTestId("whatsapp-groups").scrollIntoViewIfNeeded();
    await v.screenshot({ path: process.env.WORK + `/shots/wa-${n}.png` });
  }
  await a.screenshot({ path: process.env.WORK + "/shots/wa-admin.png" });
  await captains.fill("");
  await save.click();
  await a.getByText("Saved. Visitors see the links now.").waitFor();
  await a.reload();
  await captains.waitFor();
  ok(
    "a removed link stays removed",
    (await captains.inputValue()) === "" &&
      (await avengers.inputValue()) === two,
  );
  ok("no page errors", !errs.length, errs);
  await q(
    "update homepage_feature set whatsapp_captains_url=null, whatsapp_avengers_url=null, whatsapp_links_saved_at=null",
  );
  console.log(summary());
  await b.close();
  await pg.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
