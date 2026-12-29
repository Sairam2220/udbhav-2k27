// CAPTCHA end to end: real function with a test key + local stand-in for Cloudflare.
const https = require("https"),
  fs = require("fs"),
  { spawn, execSync } = require("child_process");
let pass = 0,
  fail = 0;
const ok = (n, c, x) => {
  c ? pass++ : fail++;
  console.log(
    (c ? "PASS " : "FAIL ") +
      n +
      (c ? "" : " -> " + JSON.stringify(x)?.slice(0, 400)),
  );
};
execSync(
  `openssl req -newkey rsa:2048 -nodes -keyout cf.key -out cf.csr -subj /CN=challenges.cloudflare.com 2>/dev/null; printf 'subjectAltName=DNS:challenges.cloudflare.com' > cf.ext; openssl x509 -req -in cf.csr -CA ca.pem -CAkey ca.key -CAcreateserial -out cf.pem -days 2 -extfile cf.ext 2>/dev/null`,
);
const used = new Set();
const srv = https
  .createServer(
    { key: fs.readFileSync("cf.key"), cert: fs.readFileSync("cf.pem") },
    (q, r) => {
      let b = "";
      q.on("data", (d) => (b += d));
      q.on("end", () => {
        const o = JSON.parse(b);
        const good =
          o.secret === "test-key" &&
          o.response.startsWith("good") &&
          !used.has(o.response);
        used.add(o.response);
        r.setHeader("content-type", "application/json");
        r.end(
          JSON.stringify(
            good
              ? { success: true, action: "team-id" }
              : { success: false, "error-codes": ["timeout-or-duplicate"] },
          ),
        );
      });
    },
  )
  .listen(443, "127.0.0.1");
const S = process.cwd(),
  R = process.env.ROOT;
const env = {
  ...process.env,
  DENO_CERT: S + "/ca.pem",
  NO_PROXY: "*",
  DENO_NO_PACKAGE_JSON: "1",
  DENO_SERVE_ADDRESS: "tcp:127.0.0.1:9190",
  SUPABASE_URL: "http://127.0.0.1:54399",
  SUPABASE_ANON_KEY: fs.readFileSync("anon", "utf8").trim(),
  SUPABASE_SERVICE_ROLE_KEY: fs.readFileSync("svc", "utf8").trim(),
  TURNSTILE_SECRET_KEY: "test-key",
};
for (const k of ["HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy"])
  delete env[k];
const d = spawn(
  process.env.DENO,
  [
    "run",
    "-A",
    "--node-modules-dir=none",
    "--no-check",
    R + "/supabase/functions/generate-team-id/index.ts",
  ],
  { env, stdio: "ignore" },
);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const g = (b) =>
  fetch("http://127.0.0.1:9190/", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ teamName: "Human", teamSize: 4, ...b }),
  }).then(async (r) => ({ s: r.status, j: await r.json() }));
(async () => {
  for (let i = 0; i < 40; i++) {
    if (
      await g({ teamName: "x" }).then(
        () => 1,
        () => 0,
      )
    )
      break;
    await wait(300);
  }
  let r = await g({});
  ok("no token → 403, no ID", r.s === 403 && !r.j.teamId, r);
  r = await g({ captchaToken: "bad" });
  ok("wrong token → 403", r.s === 403, r);
  r = await g({ captchaToken: "good1" });
  ok("good token → Team ID", r.s === 200 && /UDB27-T/.test(r.j.teamId), r);
  r = await g({ captchaToken: "good1" });
  ok("same token twice → 403", r.s === 403, r);
  const { chromium } = require("playwright");
  const b = await chromium.launch();
  const p = await (
    await b.newContext({ viewport: { width: 390, height: 844 } })
  ).newPage();
  p.setDefaultTimeout(9000);
  let n = 0;
  await p.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  await p.route(/challenges\.cloudflare\.com/, (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body: `window.turnstile={render:(e,o)=>{window.__o=o;window.__n=(window.__n||0)+1;const b=document.createElement('button');b.textContent='I am human';b.type='button';b.onclick=()=>o.callback(window.__tok||('good-ui-'+Math.random()));e.append(b);return 'w'},remove:()=>{}}`,
    }),
  );
  await p.route(/functions\/v1\/generate-team-id/, async (r) => {
    if (r.request().method() === "OPTIONS") return r.continue();
    n++;
    const x = await g(JSON.parse(r.request().postData()));
    await r.fulfill({
      status: x.s,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(x.j),
    });
  });
  await p.goto("http://localhost:5175/register");
  await p.fill("#teamName", "Captcha Team");
  await p.getByRole("button", { name: "I am human" }).waitFor();
  await p.waitForTimeout(1500);
  ok("page: no request before the check", n === 0, n);
  const o = await p.evaluate(() => [window.__o.sitekey, window.__o.action]);
  ok(
    "page: uses the configured site key",
    o[0] === "site-test" && o[1] === "team-id",
    o,
  );
  await p.screenshot({ path: S + "/shots/fx-captcha.png" });
  await p.evaluate(() => {
    window.__tok = "bad-ui";
  });
  await p.getByRole("button", { name: "I am human" }).click();
  await p.getByText("The human check failed. Please try it again.").waitFor();
  ok(
    "page: failed check explained, new widget shown",
    (await p.evaluate(() => window.__n)) >= 2 &&
      (await p.getByRole("button", { name: "I am human" }).count()) === 1,
  );
  await p.evaluate(() => {
    window.__tok = null;
  });
  await p.getByRole("button", { name: "I am human" }).click();
  await p.getByText("Reserved", { exact: true }).waitFor();
  ok(
    "page: passes and reserves one ID, check goes away",
    (await p.getByTestId("human-check").count()) === 0 && n === 2,
    n,
  );
  const p2 = await (await b.newContext()).newPage();
  await p2.route(/fonts\.|challenges\.cloudflare/, (r) => r.abort());
  await p2.goto("http://localhost:5175/register");
  await p2.getByText(/human check could not load/).waitFor();
  ok("page: blocked script explained", true);
  await b.close();
  console.log(pass + " passed, " + fail + " failed");
  d.kill();
  srv.close();
  process.exit();
})().catch((e) => {
  console.log("STOP", String(e).slice(0, 500));
  d.kill();
  process.exit(1);
});
