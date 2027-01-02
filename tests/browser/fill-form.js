// Fills in the registration form up to the payment step, as a visitor does.
// k makes the names and students unique.
module.exports = async (p, size, k) => {
  const next = () => p.getByRole("button", { name: "Continue" }).click();
  await p.goto("http://localhost:5174/register");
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
  return { next, first };
};
