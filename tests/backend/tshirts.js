// Teams of 4, 5 and 6 from the form to the database, reports and exports.
// T-shirt sizes are no longer asked or shown; sizes saved earlier are kept.
const { pg, q, AN, B, ok, fn, login, reg, today, summary } = require("./lib");
let k = (Date.now() + 5e7) % 1e8;

(async () => {
  let r;
  const A = await login("admin@test.local"),
    L = await login("lead@test.local");
  const send = (b) => fn("submit-registration", b);
  const count = async () => (await q("select count(*)::int n from teams"))[0].n;
  const ids = {};
  for (const size of [4, 5, 6]) {
    const b = reg({ size });
    // An old page that is still open may send a size: it is ignored.
    if (size === 5) b.members.forEach((m) => (m.tshirtSize = "M"));
    r = await send(b);
    ids[size] = r.j.teamId;
    const rows = await q(
      "select m.member_number n,m.full_name f,m.tshirt_size s,p.amount a from team_members m join teams t on t.id=m.team_id join payments p on p.team_id=t.id where t.team_id=$1 order by 1",
      [r.j.teamId],
    );
    ok(
      `${size} members: saved in order, no size asked or saved`,
      r.s === 200 &&
        rows.length === size &&
        rows.every(
          (x, i) =>
            x.n === i + 1 &&
            x.f === b.members[i].fullName &&
            x.s === null &&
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
      `${size} members: admin details without sizes`,
      d.members.length === size &&
        !JSON.stringify(d.members).includes("tshirt"),
      d,
    );
  }
  const n0 = await count();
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
  // a team that registered while sizes were asked
  const old = (await q("select id from teams where team_id=$1", [ids[4]]))[0]
    .id;
  await q("update team_members set tshirt_size='XL' where team_id=$1", [old]);
  r = await fn("admin-api", { action: "team_details", teamId: old }, A);
  ok(
    "older team with sizes still opens, sizes not shown",
    r.s === 200 && !JSON.stringify(r.j.members).includes("tshirt"),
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
  ok(
    "its saved sizes are kept",
    (
      await q(
        "select 1 from team_members where team_id=$1 and tshirt_size='XL'",
        [old],
      )
    ).length === 4,
  );
  for (const type of ["domain_teams", "confirmed_registrations"]) {
    r = await fn("admin-api", { action: "report", type }, A);
    ok(
      type + " report has no sizes",
      !r.j.columns.some((c) => /shirt/i.test(c)) &&
        r.j.rows.length > 0 &&
        r.j.rows.every((x) => x.length === r.j.columns.length),
    );
  }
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
