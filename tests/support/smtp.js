// Fake Gmail server: accepts one made-up password and writes mails to mails.jsonl.
const { SMTPServer } = require("smtp-server"),
  { simpleParser } = require("mailparser"),
  fs = require("fs");
const srv = new SMTPServer({
  secure: true,
  key: fs.readFileSync("k.pem"),
  cert: fs.readFileSync("c.pem"),
  authMethods: ["PLAIN", "LOGIN"],
  onAuth(a, s, cb) {
    a.password === "goodpassword1234"
      ? cb(null, { user: a.username })
      : cb(
          Object.assign(new Error("Username and Password not accepted"), {
            responseCode: 535,
          }),
        );
  },
  onData(st, s, cb) {
    simpleParser(st, (e, m) => {
      fs.appendFileSync(
        "mails.jsonl",
        JSON.stringify({
          to: m.to?.text,
          from: m.from?.text,
          subject: m.subject,
          html: m.html,
          text: m.text,
          att: m.attachments.map((a) => a.filename),
        }) + "\n",
      );
      cb();
    });
  },
});
srv.onRcptTo = (a, s, cb) =>
  fs.existsSync("refuse")
    ? cb(Object.assign(new Error("Mailbox unavailable"), { responseCode: 550 }))
    : cb();
srv.on("error", (e) => console.log("E", e.message));
srv.listen(465, "127.0.0.1", () => console.log("smtp up"));
