// "Our Moments": six equal photographs, then the large group photograph, then the footer.
const { chromium } = require("playwright");
const S = process.env.WORK;
const ok = (n, c, x) =>
  console.log(
    (c ? "PASS " : "FAIL ") + n + (c ? "" : " -> " + JSON.stringify(x)),
  );
(async () => {
  const b = await chromium.launch();
  for (const [name, width, height, columns] of [
    ["desktop", 1440, 900, 3],
    ["tablet", 820, 1180, 2],
    ["phone", 390, 844, 1],
  ]) {
    const p = await b.newPage({ viewport: { width, height } });
    p.setDefaultTimeout(9000);
    await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    await p.goto("http://localhost:5174/");
    const cards = p.locator("#home-gallery .gallery-card");
    for (const card of await cards.all()) {
      await card.scrollIntoViewIfNeeded();
      await p.waitForTimeout(150);
    }
    await p.waitForTimeout(1200);
    const box = await cards.evaluateAll((all) =>
      all.map((e) => {
        const r = e.getBoundingClientRect(),
          i = e.querySelector("img");
        return {
          x: r.x,
          y: r.y + scrollY,
          w: e.offsetWidth,
          h: e.offsetHeight,
          loaded: i.complete && i.naturalWidth > 0,
        };
      }),
    );
    const six = box.slice(0, 6),
      group = box[6];
    ok(
      `${name}: exactly 7 photographs, all loaded`,
      box.length === 7 && box.every((c) => c.loaded),
      box,
    );
    ok(
      `${name}: six equal cards in ${columns} column(s)`,
      new Set(six.map((c) => Math.round(c.x))).size === columns &&
        six.every(
          (c) => Math.abs(c.w - six[0].w) <= 1 && Math.abs(c.h - six[0].h) <= 1,
        ),
      six,
    );
    const footer = await p
      .locator("footer")
      .last()
      .evaluate((e) => e.getBoundingClientRect().y + scrollY);
    ok(
      `${name}: group photograph is full width below the grid and above the footer`,
      group.y >= six[5].y + six[5].h &&
        Math.abs(
          group.w - (Math.max(...six.map((c) => c.x + c.w)) - six[0].x),
        ) <= 2 &&
        footer >= group.y + group.h + 40,
      { group, footer },
    );
    if (name === "desktop")
      ok(
        "desktop: group photograph is 16:7",
        Math.abs(group.w / group.h - 16 / 7) < 0.02,
        group,
      );
    ok(
      `${name}: no sideways scroll`,
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p
      .locator("#home-gallery")
      .screenshot({ path: `${S}/shots/gallery-${name}.png` });
    let opened = 0;
    for (let i = 0; i < 7; i++) {
      await cards.nth(i).click();
      await p.getByText(`${i + 1} / 7`).waitFor();
      // Really visible: decoded, inside the window and not covered by anything.
      const seen = await p
        .getByRole("dialog")
        .locator("img")
        .evaluate(async (e) => {
          await e.decode();
          const r = e.getBoundingClientRect();
          const d = e.closest("[role=dialog]").getBoundingClientRect();
          return (
            r.top >= 0 &&
            r.bottom <= innerHeight &&
            r.height > 100 &&
            d.top === 0 &&
            d.height === innerHeight &&
            [r.top + 5, r.top + r.height / 2, r.bottom - 5].every(
              (y) => document.elementFromPoint(r.x + r.width / 2, y) === e,
            )
          );
        });
      if (seen) opened++;
      if (i === 6)
        await p.screenshot({ path: `${S}/shots/lightbox-${name}.png` });
      await p.keyboard.press("Escape");
      await p.getByRole("dialog").waitFor({ state: "detached" });
    }
    ok(`${name}: all 7 open in the lightbox`, opened === 7, opened);
    await cards.nth(6).click();
    await p.getByRole("button", { name: "Next image" }).click();
    await p.getByText("1 / 7").waitFor();
    await p.getByRole("button", { name: "Previous image" }).click();
    ok(
      `${name}: next and previous go through all seven`,
      await p.getByText("7 / 7").isVisible(),
    );
    await p.close();
  }
  await b.close();
})().catch((e) => {
  console.log("STOP", String(e).slice(0, 400));
  process.exit(1);
});
