// Serves a production build of the website, with the headers of vercel.json.
const http = require("http"),
  fs = require("fs"),
  path = require("path");
const R = process.env.DIST;
const RULES = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../../vercel.json"), "utf8"),
).headers.map((rule) => [new RegExp(`^${rule.source}$`), rule.headers]);
const T = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};
http
  .createServer((q, r) => {
    let f = path.join(R, decodeURIComponent(q.url.split("?")[0]));
    if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory())
      f = R + "/index.html";
    for (const [source, headers] of RULES)
      if (source.test(q.url.split("?")[0]))
        for (const { key, value } of headers) r.setHeader(key, value);
    r.writeHead(200, {
      "content-type": T[path.extname(f)] || "application/octet-stream",
    });
    fs.createReadStream(f).pipe(r);
  })
  .listen(+process.env.P || 5174);
