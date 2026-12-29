// T-shirt sizes from the form to the database, reports and exports.
const { pg, q, AN, B, ok, fn, login, reg, today, summary } = require("./lib");
let k = (Date.now() + 5e7) % 1e8;

(async () => {
  let r;
  const A = await login("admin@test.local"),
    L = await login("lead@test.local");
  const SZ = ["XS", "S", "M", "L", "XL", "XXL (2XL)", "3XL", "4XL", "5XL"];
  const send = (b) => fn("submit-registration", b);
  const count = async () => (await q("select count(*)::int n from teams"))[0].n;
  const ids = {};
  for (const size of [4, 5, 6]) {
    const b = reg({ size });
    b.members.forEach((m, i) => (m.tshirtSize = SZ[(i * 2 + size) % 9]));
    r = await send(b);
    ids[size] = r.j.teamId;
    const rows = await q(
      "select m.member_number n,m.full_name f,m.tshirt_size s,p.amount a from team_members m join teams t on t.id=m.team_id join payments p on p.team_id=t.id where t.team_id=$1 order by 1",
      [r.j.teamId],
    );
    ok(
      `${size} members: each size saved on the right person`,
      r.s === 200 &&
        rows.length === size &&
        rows.every(
          (x, i) =>
            x.n === i + 1 &&
            x.s === b.members[i].tshirtSize &&
            Number(x.a) === size * 50,
        ),
      [r, rows],
    );
    const d = (
      await fn(
        "admin-api",
        {
          action: "team_details",
          teamId: (
            await q("select id from teams where team_id=$1", [r.j.teamId])
          )[0].id,
        },
        A,
      )
    ).j;
    ok(
      `${size} members: admin details show every size`,
      d.members.length === size &&
        d.members.every((m, i) => m.tshirt_size === b.members[i].tshirtSize),
      d,
    );
  }
  for (const s of SZ) {
    const b = reg({ shirt: s });
    ok("size accepted: " + s, (await send(b)).s === 200);
  }
  const n0 = await count();
  for (const size of [4, 5, 6])
    for (let i = 1; i <= size; i++) {
      const b = reg({ size });
      delete b.members[i - 1].tshirtSize;
      r = await send(b);
      ok(
        `${size} members: AVENGER-${i} without a size refused`,
        r.s === 422 &&
          JSON.stringify(r.j).includes(`AVENGER-${i}: select a T-shirt size`) &&
          r.j.details.length === 1,
        r,
      );
    }
  for (const v of ["", "XXL", "xl", "6XL", 5, null, ["M"]]) {
    const b = reg();
    b.members[1].tshirtSize = v;
    ok("bad size refused: " + JSON.stringify(v), (await send(b)).s === 422);
  }
  for (const size of [2, 3, 7])
    ok(
      size + " members still refused (team rules)",
      (await send(reg({ size }))).s === 422,
    );
  ok("refused registrations saved nothing", (await count()) === n0);
  await q(
    "insert into team_id_reservations(team_id,claim_token,team_name,team_size,expires_at) select $1,$2,$3,4,now()+interval '1 day'",
    ["UDB27-T-9" + (k % 1000), "c" + k, "x"],
  ).catch(() => {});
  // records from before the change
  const old = (await q("select id from teams where team_id=$1", [ids[4]]))[0]
    .id;
  await q("update team_members set tshirt_size=null where team_id=$1", [old]);
  r = await fn("admin-api", { action: "team_details", teamId: old }, A);
  ok(
    "older team without sizes still opens",
    r.s === 200 && r.j.members.every((m) => m.tshirt_size === null),
    r,
  );
  const p = (await q("select id from payments where team_id=$1", [old]))[0].id;
  r = await fn(
    "admin-payment",
    {
      action: "approve",
      paymentId: p,
      receiptConfirmed: true,
      receivedAmount: 200,
      receivedOn: today,
    },
    A,
  );
  ok("older team: payment can still be verified", r.s === 200, r);
  let bad;
  try {
    await q("update team_members set tshirt_size='HUGE' where team_id=$1", [
      old,
    ]);
  } catch (e) {
    bad = e;
  }
  ok("database refuses an unknown size", !!bad);
  // exports and reports
  r = await fn("admin-api", { action: "export" }, A);
  ok(
    "export has every size",
    r.j.members.every((m) => "tshirt_size" in m) &&
      r.j.members.filter((m) => m.tshirt_size).length > 40,
  );
  r = await fn("admin-api", { action: "report", type: "domain_teams" }, A);
  const c = r.j.columns.indexOf("T-Shirt Sizes"),
    row = (x) => r.j.rows.find((y) => y[0] === x)[c];
  ok(
    "teams report: all six sizes",
    row(ids[6]).split("; ").length === 6 &&
      /^AVENGER-1: 3XL; AVENGER-2: 5XL/.test(row(ids[6])),
    row(ids[6]),
  );
  ok(
    "teams report: older team",
    /^AVENGER-1: Not given/.test(row(ids[4])),
    row(ids[4]),
  );
  r = await fn(
    "admin-api",
    { action: "report", type: "confirmed_registrations" },
    A,
  );
  ok(
    "confirmed report has sizes",
    r.j.columns.includes("T-Shirt Sizes") &&
      r.j.rows.every((x) => x.length === r.j.columns.length && x.at(-1)),
  );
  // access
  const sec = (
    await q("select id from teams where domain_id='cyber' limit 1")
  )[0];
  r = await fn(
    "coordinator-api",
    { action: "team_details", teamId: sec.id },
    L,
  );
  ok(
    "lead details unchanged (no sizes)",
    r.s === 200 && !JSON.stringify(r.j.members).includes("tshirt"),
    r,
  );
  for (const t of [null, L]) {
    const x = await fetch(
      B + "/rest/v1/team_members?select=tshirt_size&limit=1",
      { headers: { apikey: AN, authorization: "Bearer " + (t || AN) } },
    );
    const j = await x.json();
    ok(
      "RLS: " + (t ? "lead" : "public") + " cannot read sizes",
      !Array.isArray(j) || !j.length,
      j,
    );
    const y = await fetch(B + "/rest/v1/rpc/register_team", {
      method: "POST",
      headers: {
        apikey: AN,
        authorization: "Bearer " + (t || AN),
        "content-type": "application/json",
      },
      body: JSON.stringify({
        p_team_name: "x",
        p_team_size: 4,
        p_first_year_team: false,
        p_domain_id: "aiml",
        p_problem_statement_id: "x",
        p_members: [],
        p_transaction_id: "x",
        p_screenshot_path: "x",
        p_amount: 1,
        p_claim_token: null,
      }),
    });
    ok(
      "register_team not callable by " + (t ? "lead" : "public"),
      (y.status >= 400 && y.status !== 404) ||
        /permission|not find/i.test(await y.text()),
      y.status,
    );
  }
  console.log(summary());
  await pg.end();
})().catch((e) => {
  console.error("CRASH", e);
  process.exit(1);
});
