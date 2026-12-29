// Stand-in for Google sign-in and Google Drive. Files live in memory. The test
// suites look inside and switch faults on through http://127.0.0.1:54398.
const https = require("https"),
  http = require("http"),
  fs = require("fs"),
  crypto = require("crypto");
const items = new Map(),
  sessions = new Map();
let fault = "",
  seq = 0;
const J = (r, s, o, h = {}) => {
  r.writeHead(s, { "content-type": "application/json", ...h });
  r.end(o === undefined ? "" : JSON.stringify(o));
};
const no = (r, s, reason) => J(r, s, { error: { errors: [{ reason }] } });
const body = (q) =>
  new Promise((f) => {
    const c = [];
    q.on("data", (d) => c.push(d));
    q.on("end", () => f(Buffer.concat(c)));
  });
const perms = () => [
  { type: "user" },
  ...(fault === "public" ? [{ type: "anyone" }] : []),
];
https
  .createServer(
    { key: fs.readFileSync("google.key"), cert: fs.readFileSync("google.pem") },
    async (q, r) => {
      const b = await body(q),
        u = new URL(q.url, "https://" + q.headers.host);
      if (u.host === "oauth2.googleapis.com") {
        const f = new URLSearchParams(b.toString());
        return f.get("refresh_token") === "test-refresh" &&
          f.get("client_secret") === "test-secret" &&
          f.get("grant_type") === "refresh_token"
          ? J(r, 200, { access_token: "drive-token", expires_in: 3600 })
          : J(r, 400, { error: "invalid_grant" });
      }
      if (q.headers.authorization !== "Bearer drive-token")
        return no(r, 401, "authError");
      if (u.pathname === "/upload/drive/v3/files" && q.method === "POST") {
        if (fault === "full") return no(r, 403, "storageQuotaExceeded");
        const m = JSON.parse(b);
        if (!items.has(m.parents?.[0])) return no(r, 404, "notFound");
        const s = String(++seq);
        sessions.set(s, m);
        return J(r, 200, undefined, {
          location: "https://www.googleapis.com/session/" + s,
        });
      }
      let m = u.pathname.match(/^\/session\/(\d+)$/);
      if (m) {
        if (fault === "cut") return no(r, 503, "backendError");
        if (fault === "slow") await new Promise((f) => setTimeout(f, 1500));
        const id = "file-" + crypto.randomUUID();
        items.set(id, { ...sessions.get(m[1]), bytes: b });
        return J(r, 200, {
          id,
          size: String(fault === "short" ? b.length - 1 : b.length),
          permissions: perms(),
        });
      }
      if (u.pathname === "/drive/v3/files" && q.method === "POST") {
        const id = "folder-" + ++seq;
        items.set(id, JSON.parse(b));
        return J(r, 200, { id });
      }
      m = u.pathname.match(/^\/drive\/v3\/files\/([\w-]+)$/);
      const f = m && items.get(m[1]);
      if (!f) return no(r, 404, "notFound");
      if (q.method === "DELETE") {
        items.delete(m[1]);
        return J(r, 204);
      }
      if (u.searchParams.get("alt") === "media") {
        r.writeHead(200, { "content-type": f.mimeType });
        return r.end(f.bytes);
      }
      J(r, 200, { id: m[1], trashed: false, permissions: perms() });
    },
  )
  .listen(443, "127.0.0.2");
http
  .createServer((q, r) => {
    const u = new URL(q.url, "http://x");
    if (u.searchParams.has("fault")) fault = u.searchParams.get("fault");
    if (u.searchParams.has("forget"))
      items.delete(u.searchParams.get("forget"));
    J(
      r,
      200,
      [...items].map(([id, f]) => ({
        id,
        name: f.name,
        type: f.mimeType,
        folder: f.parents?.[0],
        size: f.bytes?.length,
        hash:
          f.bytes && crypto.createHash("sha256").update(f.bytes).digest("hex"),
      })),
    );
  })
  .listen(54398, "127.0.0.1");
