// Serves a production build of the website.
const http = require("http"),
  fs = require("fs"),
  path = require("path");
const R = process.env.DIST;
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
    r.writeHead(200, {
      "content-type": T[path.extname(f)] || "application/octet-stream",
    });
    fs.createReadStream(f).pipe(r);
  })
  .listen(+process.env.P || 5174);
