// Shared by the backend suites: API calls, sign-in, a valid registration, counters.
const { Pool } = require("pg");
const pg = new Pool({
  host: "127.0.0.1",
  port: 55432,
  user: "postgres",
  database: "udb",
});
const fs = require("fs");
const AN = fs.readFileSync("anon", "utf8").trim();
const B = "http://127.0.0.1:54399";
let pass = 0,
  fail = 0;
const ok = (n, c, x) => {
  c ? pass++ : fail++;
  console.log(
    (c ? "PASS " : "FAIL ") +
      n +
      (c ? "" : "  -> " + JSON.stringify(x)?.slice(0, 600)),
  );
};
const fn = async (n, b, t) => {
  const r = await fetch(B + "/functions/v1/" + n, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      apikey: AN,
      authorization: "Bearer " + (t || AN),
    },
    body: JSON.stringify(b),
  });
  return { s: r.status, j: await r.json().catch(() => null) };
};
const login = async (e) =>
  (
    await (
      await fetch(B + "/auth/v1/token?grant_type=password", {
        method: "POST",
        headers: { apikey: AN, "content-type": "application/json" },
        body: JSON.stringify({ email: e, password: "password1" }),
      })
    ).json()
  ).access_token;
const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const pdf = Buffer.from("%PDF-1.4 test").toString("base64");
let k = Date.now() % 1e8;
const q = async (s, a) => (await pg.query(s, a)).rows;
const reg = (o = {}) => {
  const n = o.size || 4;
  k++;
  return {
    team: {
      teamName: o.name || "Ops " + k,
      teamSize: n,
      domainId: o.d || "aiml",
      problemStatementId: o.ps || "UDB27-AIML-001",
    },
    members: Array.from({ length: n }, (_, i) => ({
      memberNumber: i + 1,
      fullName: "Ops " + (i + 1),
      yearOfStudy: "2nd Year",
      branch: "IT",
      registrationNumber: "O" + k + i,
      email: `o${i}.${k}@example.com`,
      collegeType: "SRKR",
      collegeName: "",
      tshirtSize: o.shirt || "M",
      ...(i
        ? {}
        : {
            whatsappMobileNumber: "9876543210",
            alternateMobileNumber: "9876543211",
          }),
    })),
    payment: {
      transactionId: o.txn || "4" + String(k).padStart(11, "0"),
      screenshotBase64: png,
      screenshotMime: "image/png",
    },
  };
};
const today = new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10);
module.exports = {
  pg,
  q,
  fs,
  AN,
  B,
  ok,
  fn,
  login,
  png,
  pdf,
  reg,
  today,
  summary: () => `${pass} passed, ${fail} failed`,
};
