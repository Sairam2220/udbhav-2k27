// The registration form refuses a used team name and registered students
// before the payment step, on a laptop and a phone.
const { chromium } = require("playwright");
const { pg, ok, fn, reg, summary } = require("../backend/lib");
(async () => {
  const b = await chromium.launch();
  const n = String(Date.now()).slice(-7);
  for (const [size, width, height] of [
    ["laptop", 1280, 900],
    ["phone", 390, 844],
  ]) {
    const taken = reg({ name: `Taken ${size} ${n}` });
    await fn("submit-registration", taken);
    const fresh = reg({ name: `Fresh ${size} ${n}` });
    const p = await b.newPage({ viewport: { width, height } });
    p.setDefaultTimeout(9000);
    const errs = [];
    p.on("pageerror", (e) => errs.push("" + e));
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    const next = () => p.getByRole("button", { name: "Continue" }).click();
    const member = async (m) => {
      const id = `#m${m.memberNumber}`;
      await p.fill(id + "-fullName", m.fullName);
      await p.selectOption(id + "-year", m.yearOfStudy);
      await p.selectOption(id + "-branch", m.branch);
      await p.fill(id + "-regno", m.registrationNumber);
      await p.fill(id + "-email", m.email);
      await p
        .locator("main button", { hasText: /^SRKR$/ })
        .nth(m.memberNumber === 1 ? 0 : m.memberNumber - 2)
        .click();
    };
    await p.goto("http://localhost:5174/register");
    await p.fill("#teamName", taken.team.teamName.toUpperCase());
    await p.getByText("Reserved", { exact: true }).waitFor();
    await next();
    await p
      .getByText(
        "This team name already exists. Please choose another team name.",
      )
      .waitFor();
    ok(
      size + ": used name stops at the first step",
      await p.locator("#teamName").isVisible(),
    );
    await p.screenshot({
      path: `${process.env.WORK}/shots/unique-name-${size}.png`,
    });
    await p.fill("#teamName", fresh.team.teamName);
    await next();
    await p.locator("#m1-whatsapp").waitFor();
    ok(size + ": a free name goes on", true);
    await member(fresh.members[0]);
    await p.fill("#m1-whatsapp", "9876543210");
    await p.fill("#m1-alternate", "9876543211");
    await next();
    await p.locator("#m2-fullName").waitFor();
    await member({
      ...fresh.members[1],
      registrationNumber: taken.members[1].registrationNumber,
    });
    await member({ ...fresh.members[2], email: taken.members[2].email });
    await member(fresh.members[3]);
    await next();
    await p
      .getByText(
        "This registration number is already registered in another team.",
      )
      .waitFor();
    ok(
      size + ": registered students are named before paying",
      (await p
        .getByText("This email address is already registered in another team.")
        .count()) === 1 &&
        (await p.locator("#problemStatementId").count()) === 0,
    );
    await p.fill("#m2-regno", fresh.members[1].registrationNumber);
    await p.fill("#m3-email", fresh.members[2].email);
    // Without the check the team can go on; the server still decides.
    await p.route(/functions\/v1\/submit-registration/, (r) => r.abort());
    await next();
    await p.locator("#problemStatementId").waitFor();
    ok(size + ": corrected, and a failed check does not block", true);
    ok(
      size + ": no sideways scroll or page errors",
      !errs.length &&
        (await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        )),
      errs,
    );
    await p.close();
  }
  console.log(summary());
  await b.close();
  await pg.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
