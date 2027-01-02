// One team per student and one team per name, through the real functions.
const { pg, q, AN, B, ok, fn, reg, summary } = require("./lib");
const NAME = "This team name already exists. Please choose another team name.";
(async () => {
  const send = (b) => fn("submit-registration", b);
  const check = (teamName, members = []) =>
    fn("submit-registration", { action: "check", teamName, members });
  const count = async () =>
    (
      await q(
        "select (select count(*) from teams)||'/'||(select count(*) from team_members)||'/'||(select count(*) from payments) n",
      )
    )[0].n;
  const n = String(Date.now()).slice(-7);
  const name = `Code Warriors ${n}`;
  const first = reg({ name });
  let r = await send(first);
  ok("first team registers", r.s === 200, r);
  const id = r.j.teamId;
  const before = await count();
  const files = async () => (await (await fetch(B + "/_files")).json()).length;
  const filesBefore = await files();

  // ---- team names
  for (const [what, other] of [
    ["same name", name],
    ["other capitals", name.toUpperCase()],
    ["extra spaces", `  Code   Warriors\t${n} `],
    ["a no-break space", `Code\u00a0Warriors ${n}`],
    ["an invisible character", `Code\u200b Warriors ${n}`],
  ]) {
    r = await send(reg({ name: other }));
    ok("refused: " + what, r.s === 409 && r.j.error === NAME, r);
  }
  ok(
    "a different name passes",
    (await send(reg({ name: name + " B" }))).s === 200,
  );

  // ---- students
  const with_ = (i, change) => {
    const b = reg();
    Object.assign(b.members[i], change);
    return b;
  };
  const s = first.members[1];
  const refused = async (what, body, members, field) => {
    const r = await send(body);
    const text = field === "email" ? "email address" : "registration number";
    ok(
      "refused: " + what,
      r.s === 409 &&
        JSON.stringify(r.j.details) ===
          JSON.stringify(
            members.map(
              (m) =>
                `AVENGER-${m}: this ${text} is already registered in another team.`,
            ),
          ),
      r,
    );
  };
  const no = s.registrationNumber;
  await refused(
    "same registration number, new email",
    with_(2, { registrationNumber: no }),
    [3],
  );
  await refused(
    "written in small letters with dashes",
    with_(2, {
      registrationNumber: no.toLowerCase().replace(/(.)(.)/, "$1-$2/"),
    }),
    [3],
  );
  await refused(
    "an SRKR student who chose Other",
    with_(1, {
      registrationNumber: no,
      collegeType: "Other",
      collegeName: "S.R.K.R. Engineering College",
    }),
    [2],
  );
  await refused(
    "same email, new number",
    with_(3, { email: s.email.toUpperCase() }),
    [4],
    "email",
  );
  await refused(
    "the leader of another team as a member",
    with_(1, { registrationNumber: first.members[0].registrationNumber }),
    [2],
  );
  const two = reg();
  two.members[0].registrationNumber = no;
  two.members[3].registrationNumber = first.members[2].registrationNumber;
  await refused("two students are both named", two, [1, 4]);
  r = await send(
    with_(1, {
      registrationNumber: no,
      collegeType: "Other",
      collegeName: "Another College",
    }),
  );
  ok("same number at another college is another student", r.s === 200, r);
  r = await send(
    with_(1, {
      registrationNumber: no,
      collegeType: "Other",
      collegeName: "another  college.",
    }),
  );
  ok("but only once at that college", r.s === 409, r);

  // ---- nothing is left behind, nothing else changed
  const [a, b_] = [before, await count()].map((x) => x.split("/").map(Number));
  ok(
    "refusals saved nothing",
    b_[0] === a[0] + 2 && b_[1] === a[1] + 8 && b_[2] === a[2] + 2,
    [a, b_],
  );
  ok(
    "and left no screenshots",
    (await files()) === filesBefore + 2,
    await files(),
  );

  // ---- a team that repeats its own registration
  r = await send(first);
  ok("the same registration again gets its Team ID", r.j.teamId === id, r);
  r = await send({
    ...first,
    payment: { ...first.payment, transactionId: reg().payment.transactionId },
  });
  ok("with another payment it is refused", r.s === 409, r);

  // ---- a payment that was rejected still holds its name and students
  await q("update teams set registration_status='rejected' where team_id=$1", [
    id,
  ]);
  ok("a rejected team keeps its name", (await send(reg({ name }))).s === 409);

  // ---- the check before paying
  r = await check(name.toLowerCase(), two.members);
  ok(
    "check names every problem",
    r.s === 200 &&
      r.j.teamNameTaken === true &&
      JSON.stringify(r.j.members.map((m) => [m.memberNumber, m.field])) ===
        '[[1,"registrationNumber"],[4,"registrationNumber"]]',
    r,
  );
  ok("check does not say which team", !/UDB27|Code/i.test(JSON.stringify(r.j)));
  r = await check("Free name " + n, reg().members);
  ok("check passes a free team", !r.j.teamNameTaken && !r.j.members.length, r);
  for (const bad of [undefined, null, "x", [null], [{ memberNumber: 1e20 }]]) {
    r = await check(undefined, bad);
    ok("check survives " + JSON.stringify(bad), r.s === 200, r);
  }
  r = await fetch(B + "/rest/v1/rpc/registration_conflicts", {
    method: "POST",
    headers: {
      apikey: AN,
      authorization: "Bearer " + AN,
      "content-type": "application/json",
    },
    body: JSON.stringify({ p_team_name: name, p_members: [] }),
  });
  ok("visitors cannot ask the database directly", r.status >= 400, r.status);

  // ---- at the same moment
  const race = async (what, bodies) => {
    const all = await Promise.all(bodies.map(send));
    ok(
      what,
      all.filter((x) => x.s === 200).length === 1 &&
        all.filter((x) => x.s === 409).length === bodies.length - 1,
      all.map((x) => [x.s, x.j?.error]),
    );
  };
  await race(
    "10 teams, one name: one wins",
    Array.from({ length: 10 }, () => reg({ name: "Race " + n })),
  );
  const shared = reg().members[1];
  await race(
    "10 teams, one student: one wins",
    Array.from({ length: 10 }, (_, i) =>
      with_(1 + (i % 3), {
        registrationNumber: shared.registrationNumber,
        email: shared.email,
      }),
    ),
  );
  // Each pair shares two students in the opposite order.
  const [x, y] = reg().members.slice(1, 3);
  const pick = ({ registrationNumber, email }) => ({
    registrationNumber,
    email,
  });
  await race(
    "opposite order: one wins, no deadlock",
    Array.from({ length: 10 }, (_, i) => {
      const b = with_(1, pick(i % 2 ? x : y));
      Object.assign(b.members[2], pick(i % 2 ? y : x));
      return b;
    }),
  );
  console.log(summary());
  await pg.end();
})().catch((e) => {
  console.log("CRASH", e);
  process.exit(1);
});
