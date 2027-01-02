// One admin account signed in on two devices, and a sign-in that was ended.
const { chromium } = require("playwright");
const { pg, q, AN, B, ok, login, summary } = require("../backend/lib");
const U = "http://localhost:5174";
(async () => {
  const email = `session-${Date.now()}@test.local`;
  await q(
    "with u as (insert into auth.users(email,password) values($1,'password1') returning id) insert into admin_users(user_id,email) select id,$1 from u",
    [email],
  );
  const b = await chromium.launch();
  const errs = [];
  const device = async () => {
    const p = await (await b.newContext()).newPage();
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => errs.push("" + e));
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    return p;
  };
  const signIn = async (p, path) => {
    if (path) await p.goto(U + path);
    await p.locator("input[type=email]").fill(email);
    await p.locator("input[type=password]").fill("password1");
    await p.locator("form button[type=submit]").click();
  };
  const text = (p) => p.locator("body").innerText();
  const refresh = async (p) => {
    const answer = p.waitForResponse(
      (r) => r.url().endsWith("/admin-api") && r.request().method() === "POST",
    );
    await p
      .getByRole("button", { name: /refresh/i })
      .first()
      .click();
    return (await answer).status();
  };
  const dashboard = (p) =>
    p
      .getByRole("button", { name: /refresh/i })
      .first()
      .waitFor();

  const laptop = await device();
  await signIn(laptop, "/admin/login");
  await dashboard(laptop);
  ok("admin signs in on a laptop", (await refresh(laptop)) === 200);

  const phone = await device();
  await signIn(phone, "/admin/login");
  await dashboard(phone);
  await phone
    .getByRole("button", { name: /sign out|log ?out/i })
    .first()
    .click();
  await phone.locator("input[type=password]").waitFor();
  ok("signs out on a phone", phone.url().endsWith("/admin/login"));
  ok("the laptop stays signed in", (await refresh(laptop)) === 200);

  await signIn(phone, "/verifier/login");
  const other = phone.getByRole("button", { name: /use another account/ });
  await other.waitFor();
  ok(
    "an admin without the role is not a verifier",
    /does not have active Payment Verifier access/.test(await text(phone)),
  );
  await other.click();
  await phone.locator("input[type=password]").waitFor();
  ok("leaving that page keeps the laptop too", (await refresh(laptop)) === 200);

  // Every session ended on the server, as a "sign out everywhere" does.
  await fetch(B + "/auth/v1/logout?scope=global", {
    method: "POST",
    headers: { apikey: AN, authorization: "Bearer " + (await login(email)) },
  });
  await refresh(laptop);
  await laptop.locator("input[type=password]").waitFor();
  ok(
    "an ended sign-in returns to the sign-in form",
    laptop.url().endsWith("/admin/login") &&
      !/access required/i.test(await text(laptop)),
    laptop.url(),
  );
  await signIn(laptop);
  await dashboard(laptop);
  ok("signing in again works", (await refresh(laptop)) === 200);
  ok("no page errors", !errs.length, errs);
  console.log(summary());
  await b.close();
  await pg.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
