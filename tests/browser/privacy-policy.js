// The public Privacy Policy page and its editor in the Admin Panel.
const { chromium } = require("playwright");
const { pg, q, ok, fn, login, summary } = require("../backend/lib");
const U = "http://localhost:5174";
(async () => {
  const email = `policy-browser-${Date.now()}@test.local`;
  await q(
    "with u as (insert into auth.users(email,password) values($1,'password1') returning id) insert into admin_users(user_id,email) select id,$1 from u",
    [email],
  );
  await q("delete from privacy_policy_versions");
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
  const visit = async (p) => {
    await p.goto(U + "/privacy-policy");
    await p.getByText("Last updated:").waitFor();
    return p.locator("main").innerText();
  };
  const laptop = await open(1366, 768),
    phone = await open(390, 844);

  // ---- public
  let text = await visit(laptop);
  ok(
    "opens without signing in, with the built-in text",
    /1 January 2027/.test(text) &&
      /What we collect and why/.test(text) &&
      !/could not be loaded/.test(text),
    text.slice(0, 200),
  );
  ok(
    "nothing to edit there",
    (await laptop
      .locator("main")
      .locator("input, textarea, button, a[href*=admin]")
      .count()) === 0,
  );
  ok(
    "no footer link on public pages",
    (await laptop.locator("footer a[href='/privacy-policy']").count()) === 0,
  );
  await visit(phone);
  ok(
    "fits a phone",
    await phone.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );

  // ---- admin panel
  const a = await open(1366, 900);
  await a.goto(U + "/admin#privacy");
  await a.locator("#admin-password").waitFor();
  ok("the editor needs a sign-in", /\/admin\/login$/.test(a.url()));
  await a.fill("#admin-email", email);
  await a.fill("#admin-password", "password1");
  await a.click("button[type=submit]");
  await a.waitForURL(/\/admin$/);
  await a
    .locator("nav")
    .getByRole("button", { name: "Settings" })
    .first()
    .click();
  await a.getByRole("tab", { name: "Privacy Policy" }).click();
  const publish = a.getByRole("button", { name: "Publish changes" });
  await publish.waitFor();
  ok("nothing to publish before a change", await publish.isDisabled());
  const heading = a.getByLabel("Heading").first(),
    body = a.getByLabel("Text").first();
  await heading.fill("");
  ok("an empty heading cannot be published", await publish.isDisabled());
  await heading.fill("About us");
  await body.fill(
    "<img src=x onerror=window.hit=1>\n\n- Contact: write to help@example.com today",
  );
  await a.getByRole("button", { name: "Move section 1 down" }).click();
  const send = async () => {
    await publish.click();
    await a
      .getByRole("dialog")
      .getByRole("button", { name: "Publish", exact: true })
      .click();
  };
  await send();
  await a.getByText("Published. Visitors see it now.").waitFor();
  await a.getByText(/^Version 1, published/).waitFor();
  ok("admin publishes", true);

  text = await visit(laptop);
  const titles = await laptop.locator("main h2").allInnerTexts();
  ok(
    "visitors see the new text and order",
    titles[0] === "Corrections and deletion" && titles[1] === "About us",
    titles.slice(0, 3),
  );
  ok(
    "HTML is only text, the email is a link",
    text.includes("<img src=x") &&
      !(await laptop.evaluate(() => window.hit)) &&
      (await laptop.locator('a[href="mailto:help@example.com"]').count()) === 1,
  );

  // ---- another admin publishes first
  await fn(
    "admin-api",
    {
      action: "privacy_policy_publish",
      version: 1,
      sections: [{ title: "Newer", body: "From another admin." }],
    },
    await login(email),
  );
  await heading.fill("Old page");
  await send();
  await a.getByText(/Another admin published a newer version/).waitFor();
  ok("an older page does not overwrite it", true);
  await a.getByRole("button", { name: "Discard and reload" }).click();
  await a.getByText(/^Version 2, published/).waitFor();
  ok("reload shows the newer text", (await heading.inputValue()) === "Newer");
  await a.setViewportSize({ width: 390, height: 844 });
  await a.waitForTimeout(300);
  ok(
    "the editor fits a phone",
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await a.screenshot({
    path: process.env.WORK + "/shots/privacy-editor-phone.png",
  });

  // ---- the server cannot be reached
  await laptop.route(/functions\/v1/, (r) => r.abort());
  text = await visit(laptop);
  ok(
    "without a connection: the built-in text and a note",
    /could not be loaded/.test(text) && /What we collect and why/.test(text),
  );
  ok("no page errors", !errs.length, errs);
  await q("delete from privacy_policy_versions");
  console.log(summary());
  await b.close();
  await pg.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
