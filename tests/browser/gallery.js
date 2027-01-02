// "Our Moments": six photographs in a rotating row, then the group photograph.
const { chromium } = require("playwright");
const S = process.env.WORK;
const ok = (n, c, x) =>
  console.log(
    (c ? "PASS " : "FAIL ") + n + (c ? "" : " -> " + JSON.stringify(x)),
  );
(async () => {
  const b = await chromium.launch();
  for (const [name, width, height] of [
    ["desktop", 1440, 900],
    ["tablet", 820, 1180],
    ["phone", 390, 844],
  ]) {
    const p = await b.newPage({
      viewport: { width, height },
      // Stops the row from moving on by itself while it is checked.
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(9000);
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    await p.goto("http://localhost:5174/home");
    const gallery = p.locator("#home-gallery");
    await gallery.scrollIntoViewIfNeeded();
    const cards = gallery.locator(".mg-card");
    const center = gallery.locator(".mg-card[data-slot=center]");
    const group = gallery.locator(".gallery-card");
    ok(
      `${name}: six photographs and the group photograph`,
      (await cards.count()) === 6 && (await group.count()) === 1,
    );
    const shown = async () => {
      await p.waitForTimeout(700);
      return center.getAttribute("aria-label");
    };
    const first = await shown();
    const seen = new Set([first]);
    for (let i = 0; i < 5; i++) {
      await gallery.getByRole("button", { name: "Next moment" }).click();
      seen.add(await shown());
    }
    ok(`${name}: the arrow shows all six`, seen.size === 6, [...seen]);
    await gallery.getByRole("button", { name: "Next moment" }).click();
    ok(`${name}: and starts again`, (await shown()) === first);

    /** Really visible: decoded, inside the window and not covered. */
    const open = () =>
      p
        .getByRole("dialog")
        .locator("img")
        .evaluate(async (e) => {
          await e.decode();
          const r = e.getBoundingClientRect();
          return (
            r.top >= 0 &&
            r.bottom <= innerHeight &&
            r.height > 100 &&
            document.elementFromPoint(
              r.x + r.width / 2,
              r.top + r.height / 2,
            ) === e
          );
        });
    await center.click();
    await p.getByText("1 / 7").waitFor();
    let visible = 0;
    for (let i = 1; i <= 7; i++) {
      await p.getByText(`${i} / 7`).waitFor();
      if (await open()) visible++;
      await p.getByRole("button", { name: "Next image" }).click();
    }
    ok(
      `${name}: all seven open in the lightbox`,
      visible === 7 && (await p.getByText("1 / 7").isVisible()),
      visible,
    );
    await p.keyboard.press("Escape");
    await p.getByRole("dialog").waitFor({ state: "detached" });
    await group.scrollIntoViewIfNeeded();
    await group.click();
    await p.getByText("7 / 7").waitFor();
    ok(`${name}: the group photograph opens`, await open());
    await p.keyboard.press("Escape");
    ok(
      `${name}: no sideways scroll`,
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await gallery.screenshot({ path: `${S}/shots/gallery-${name}.png` });
    await p.close();
  }
  await b.close();
})().catch((e) => {
  console.log("STOP", String(e).slice(0, 400));
  process.exit(1);
});
