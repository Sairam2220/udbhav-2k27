// Sample PPT and task attachment downloads. Run after backend/security-fixes.
const { chromium } = require("playwright");
const { Pool } = require("pg");
const pg = new Pool({
  host: "127.0.0.1",
  port: 55432,
  user: "postgres",
  database: "udb",
});
const fs = require("fs");
let g = 0,
  b = 0;
const ok = (n, c, x) => {
  c ? g++ : b++;
  console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " " + JSON.stringify(x)));
};
(async () => {
  await pg.query("delete from sample_ppt where file_path='none/x.pptx'");
  await pg.query("update homepage_feature set sample_ppt_visible=true");
  const br = await chromium.launch();
  const p = await (await br.newContext({ acceptDownloads: true })).newPage();
  p.setDefaultTimeout(9000);
  await p.route(/fonts\./, (r) => r.abort());
  const get = async (url, name) => {
    await p.goto("http://localhost:5174" + url);
    const bt = p
      .getByRole("button", { name: /Download|Guide|attachment/i })
      .first();
    await bt.waitFor();
    const [d] = await Promise.all([p.waitForEvent("download"), bt.click()]);
    const f = await d.path();
    ok(
      url + " downloads " + d.suggestedFilename(),
      d.suggestedFilename() === name && fs.statSync(f).size > 0,
      d.suggestedFilename(),
    );
  };
  await get("/sample-ppt", "a.pptx");
  const bt = p.getByRole("button", { name: /Download/ }).first();
  await pg.query("update homepage_feature set sample_ppt_visible=false");
  await bt.click();
  await p.getByText("Sample PPT is not available.").waitFor();
  ok("page left open: download refused right after switching off", true);
  await get("/tasks", "Guide.pdf");
  await br.close();
  console.log(g + " passed, " + b + " failed");
  process.exit();
})().catch((e) => {
  console.log("STOP", e.message.slice(0, 400));
  process.exit(1);
});
