// Minimal Supabase emulator: PostgREST proxy + tiny auth/storage + function proxy
const http = require("http"),
  crypto = require("crypto"),
  jwt = require("jsonwebtoken"),
  { Pool } = require("pg");
const SECRET = "local-test-secret-local-test-secret-123";
const pg = new Pool({
  host: "127.0.0.1",
  port: 55432,
  user: "postgres",
  database: "udb",
});
const files = new Map();
// Like Supabase Auth: a token stops working when its session has ended, while
// the database accepts it until it expires.
const sessions = new Map();
const signIn = (u, sid = crypto.randomUUID()) => {
  sessions.set(sid, u.id);
  return {
    access_token: jwt.sign(
      {
        sub: u.id,
        role: "authenticated",
        email: u.email,
        aud: "authenticated",
        session_id: sid,
      },
      SECRET,
      { expiresIn: 3600 },
    ),
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1e3) + 3600,
    refresh_token: "r-" + sid,
    user: U(u),
  };
};
const FN = JSON.parse(process.env.FN);
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "*",
};
const J = (r, s, o) => {
  r.writeHead(s, { ...cors, "content-type": "application/json" });
  r.end(JSON.stringify(o));
};
const U = (u) => ({
  id: u.id,
  aud: "authenticated",
  role: "authenticated",
  email: u.email,
  app_metadata: {},
  user_metadata: u.user_metadata || {},
  // An invitation that was never used has neither.
  ...(u.password ? { email_confirmed_at: new Date().toISOString() } : {}),
  ...(u.banned ? { banned_until: "2099-01-01T00:00:00Z" } : {}),
  created_at: new Date().toISOString(),
});
http
  .createServer((q, r) => {
    const ch = [];
    q.on("data", (c) => ch.push(c));
    q.on("end", async () => {
      try {
        const b = Buffer.concat(ch);
        const url = new URL(q.url, "http://x");
        const p = url.pathname;
        if (q.method === "OPTIONS") {
          r.writeHead(200, cors);
          return r.end();
        }
        const proxy = (port, path) => {
          const h = { ...q.headers, host: "127.0.0.1" };
          if (!h.authorization && h.apikey)
            h.authorization = "Bearer " + h.apikey;
          delete h.apikey;
          delete h["transfer-encoding"];
          h["content-length"] = b.length;
          const x = http.request(
            { host: "127.0.0.1", port, path, method: q.method, headers: h },
            (y) => {
              r.writeHead(y.statusCode, {
                ...y.headers,
                ...cors,
                "access-control-expose-headers": "*",
              });
              y.pipe(r);
            },
          );
          x.on("error", (e) => J(r, 502, { error: String(e) }));
          x.end(b);
        };
        if (p.startsWith("/rest/v1/")) return proxy(3001, q.url.slice(8));
        let m;
        if ((m = p.match(/^\/functions\/v1\/([\w-]+)/)))
          return FN[m[1]] ? proxy(FN[m[1]], q.url) : J(r, 404, {});
        if (p === "/auth/v1/token") {
          const d = JSON.parse(b);
          if (url.searchParams.get("grant_type") === "refresh_token") {
            const sid = String(d.refresh_token).slice(2);
            const own = (
              await pg.query("select * from auth.users where id=$1", [
                sessions.get(sid) ?? null,
              ])
            ).rows[0];
            return own && !own.banned
              ? J(r, 200, signIn(own, sid))
              : J(r, 400, {
                  code: "refresh_token_not_found",
                  message: "Invalid Refresh Token: Refresh Token Not Found",
                });
          }
          const u = (
            await pg.query(
              "select * from auth.users where email=$1 and password=$2",
              [d.email, d.password],
            )
          ).rows[0];
          if (!u || u.banned)
            return J(r, 400, {
              error: "invalid_grant",
              msg: "Invalid login credentials",
            });
          return J(r, 200, signIn(u));
        }
        if (p === "/auth/v1/user" && q.method === "GET") {
          // Failures that are not the visitor's fault, asked for by auth-access.js.
          const fault = jwt.decode(
            (q.headers.authorization || "").slice(7),
          )?.fault;
          if (fault === "down") return J(r, 503, { message: "unavailable" });
          if (fault === "key") return J(r, 401, { message: "Invalid API key" });
          try {
            const c = jwt.verify(
              (q.headers.authorization || "").slice(7),
              SECRET,
            );
            if (!c.sub)
              return J(r, 403, {
                code: "bad_jwt",
                message: "invalid claim: missing sub claim",
              });
            if (!sessions.has(c.session_id))
              return J(r, 403, {
                code: "session_not_found",
                message: "Session from session_id claim in JWT does not exist",
              });
            const u = (
              await pg.query("select * from auth.users where id=$1", [c.sub])
            ).rows[0];
            return u ? J(r, 200, U(u)) : J(r, 401, { msg: "no user" });
          } catch {
            return J(r, 401, { msg: "bad jwt" });
          }
        }
        if (p === "/auth/v1/user" && q.method === "PUT") {
          const c = jwt.verify(
            (q.headers.authorization || "").slice(7),
            SECRET,
          );
          const u = (
            await pg.query(
              "update auth.users set password=$2 where id=$1 returning *",
              [c.sub, JSON.parse(b).password],
            )
          ).rows[0];
          return J(r, 200, U(u));
        }
        if (p === "/auth/v1/admin/generate_link") {
          const d = JSON.parse(b);
          const otp = crypto.randomBytes(16).toString("hex");
          let u = (
            await pg.query("select * from auth.users where email=$1", [d.email])
          ).rows[0];
          if (d.type === "invite") {
            if (u)
              return J(r, 422, {
                msg: "A user with this email address has already been registered",
              });
            u = (
              await pg.query(
                "insert into auth.users(email,user_metadata) values($1,$2) returning *",
                [d.email, d.data],
              )
            ).rows[0];
          } else if (!u) return J(r, 404, { msg: "User not found" });
          await pg.query("update auth.users set otp=$2 where id=$1", [
            u.id,
            otp,
          ]);
          return J(r, 200, {
            ...U(u),
            action_link: "x",
            email_otp: "1",
            hashed_token: otp,
            redirect_to: "",
            verification_type: d.type,
          });
        }
        if (p === "/auth/v1/verify") {
          const d = JSON.parse(b);
          const u = (
            await pg.query(
              "update auth.users set otp=null where otp=$1 and not banned returning *",
              [d.token_hash],
            )
          ).rows[0];
          if (!u)
            return J(r, 403, {
              error_code: "otp_expired",
              msg: "Email link is invalid or has expired",
            });
          return J(r, 200, signIn(u));
        }
        if (p === "/auth/v1/logout") {
          const c = jwt.verify(
            (q.headers.authorization || "").slice(7),
            SECRET,
          );
          const scope = url.searchParams.get("scope") || "global";
          for (const [sid, uid] of sessions)
            if (scope === "local" ? sid === c.session_id : uid === c.sub)
              sessions.delete(sid);
          return J(r, 204, {});
        }
        if (p === "/auth/v1/admin/users" && q.method === "GET") {
          const s = new URL(q.url, "http://x").searchParams;
          const n = Number(s.get("per_page") || 50);
          const { rows } = await pg.query(
            "select * from auth.users order by id limit $1 offset $2",
            [n, n * (Number(s.get("page") || 1) - 1)],
          );
          return J(r, 200, { users: rows.map(U), aud: "authenticated" });
        }
        if (p === "/auth/v1/admin/users" && q.method === "POST") {
          const d = JSON.parse(b);
          try {
            const u = (
              await pg.query(
                "insert into auth.users(email,password,user_metadata) values($1,$2,$3) returning *",
                [d.email, d.password, d.user_metadata],
              )
            ).rows[0];
            return J(r, 200, U(u));
          } catch (e) {
            return J(r, 422, { msg: "exists" });
          }
        }
        if ((m = p.match(/^\/auth\/v1\/admin\/users\/(.+)/))) {
          const d = b.length ? JSON.parse(b) : {};
          if (q.method === "DELETE")
            await pg.query("delete from auth.users where id=$1", [m[1]]);
          if (d.ban_duration)
            await pg.query("update auth.users set banned=$2 where id=$1", [
              m[1],
              d.ban_duration !== "none",
            ]);
          if (d.password)
            await pg.query("update auth.users set password=$2 where id=$1", [
              m[1],
              d.password,
            ]);
          return J(r, 200, { id: m[1] });
        }
        if ((m = p.match(/^\/storage\/v1\/object\/list\/([\w-]+)/))) {
          const d = JSON.parse(b);
          const pre = m[1] + "/" + (d.prefix ? d.prefix + "/" : "");
          return J(
            r,
            200,
            [...files.keys()]
              .filter((k) => k.startsWith(pre))
              .map((k) => ({ name: k.slice(pre.length) })),
          );
        }
        if ((m = p.match(/^\/storage\/v1\/object\/sign\/(.+)/))) {
          if (q.method === "POST")
            return files.has(m[1])
              ? J(r, 200, { signedURL: "/object/sign/" + m[1] + "?token=t" })
              : J(r, 400, { message: "nf" });
          const f = files.get(m[1]);
          r.writeHead(f ? 200 : 404, {
            ...cors,
            "content-type": f ? f.t : "text/plain",
          });
          return r.end(f ? f.b : "");
        }
        if ((m = p.match(/^\/storage\/v1\/object\/(.+)/))) {
          const k = decodeURIComponent(m[1]);
          if (q.method === "DELETE") {
            for (const x of JSON.parse(b).prefixes) files.delete(k + "/" + x);
            return J(r, 200, []);
          }
          if (q.method === "GET") {
            const f = files.get(k);
            if (!f) return J(r, 400, { message: "nf" });
            r.writeHead(200, { ...cors, "content-type": f.t });
            return r.end(f.b);
          }
          files.set(k, { b, t: q.headers["content-type"] });
          return J(r, 200, { Key: k, Id: crypto.randomUUID() });
        }
        if (p === "/_files") return J(r, 200, [...files.keys()]);
        J(r, 404, { path: p });
      } catch (e) {
        J(r, 500, { error: String(e) });
      }
    });
  })
  .listen(54399, () => console.log("gw up"));
