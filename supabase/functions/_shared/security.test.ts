// Run with:  npx deno test --allow-env --allow-read supabase/functions/_shared/
import { failedCaptcha } from "./captcha.ts";
import { round2Open, sameStudents } from "./db.ts";
import { homeButtons } from "./homeButtons.ts";
import { overLimit, visitorAddress } from "./rateLimit.ts";

function equal(actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) !== JSON.stringify(expected))
    throw new Error(
      `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
    );
}

/** A database client that answers each table with one fixed result. */
function database(tables: Record<string, unknown>) {
  const from = (table: string) => {
    const query = {
      select: () => query,
      eq: () => query,
      maybeSingle: () => Promise.resolve(tables[table]),
    };
    return query;
  };
  // deno-lint-ignore no-explicit-any
  return { from } as any;
}

Deno.test(
  "Round 2 needs verified payment, evaluation and selection",
  async () => {
    const open = (
      payment = "approved",
      evaluation = "completed",
      registration_status = "confirmed",
      shortlisted_at: string | null = "2027-02-12T10:00:00Z",
    ) =>
      round2Open(
        database({
          payments: { data: { payment_status: payment }, error: null },
          ppt_submissions: {
            data: { evaluation_status: evaluation },
            error: null,
          },
        }),
        { id: "t", registration_status, shortlisted_at },
      );
    equal(await open(), true);
    for (const status of [
      "pending",
      "under_review",
      "rejected",
      "correction_requested",
    ])
      equal(await open(status), false);
    equal(await open("approved", "in_review"), false);
    equal(await open("approved", "not_started"), false);
    equal(await open("approved", "completed", "rejected"), false);
    equal(await open("approved", "completed", "confirmed", null), false);
  },
);

Deno.test("Sample PPT stays hidden unless its switch reads as on", async () => {
  const shown = async (result: unknown) =>
    (await homeButtons(database({ homepage_feature: result }))).samplePpt;
  equal(
    await shown({
      data: { sample_ppt_visible: true, task_board_visible: false },
      error: null,
    }),
    true,
  );
  equal(
    await shown({
      data: { sample_ppt_visible: false, task_board_visible: false },
      error: null,
    }),
    false,
  );
  equal(
    await shown({
      data: { sample_ppt_visible: "true", task_board_visible: false },
      error: null,
    }),
    false,
  );
  // One setting that cannot be read hides every button.
  equal(
    await shown({ data: { sample_ppt_visible: true }, error: null }),
    false,
  );
  equal(await shown({ data: null, error: null }), false);
  equal(
    await shown({
      data: { sample_ppt_visible: true, task_board_visible: false },
      error: { message: "x" },
    }),
    false,
  );
});

Deno.test("only the very same students get a saved Team ID back", () => {
  const student = (n: number, email = `m${n}@example.com`) => ({
    memberNumber: n,
    registrationNumber: `Reg${n}`,
    email,
  });
  const saved = [1, 2, 3, 4].map((n) => student(n));
  const again = saved
    .map((m) => ({ ...m, email: m.email.toUpperCase() }))
    .reverse();
  equal(sameStudents(saved, again), true);
  equal(sameStudents(saved, saved.slice(0, 3)), false);
  equal(
    sameStudents(saved, [...saved.slice(0, 3), student(4, "x@y.zz")]),
    false,
  );
  equal(sameStudents([], []), false);
});

const request = (headers: Record<string, string> = {}) =>
  new Request("http://localhost", { headers });

Deno.test("only the address set by Cloudflare is believed", () => {
  equal(
    visitorAddress(
      request({
        "cf-connecting-ip": "203.0.113.7",
        "x-forwarded-for": "1.2.3.4",
      }),
    ),
    "203.0.113.7",
  );
  for (const name of [
    "x-forwarded-for",
    "x-real-ip",
    "true-client-ip",
    "forwarded",
  ])
    equal(visitorAddress(request({ [name]: "1.2.3.4" })), null);
  equal(visitorAddress(request({ "cf-connecting-ip": "junk value" })), null);
  equal(
    visitorAddress(request({ "cf-connecting-ip": "2a06:98c0:3600::103" })),
    null,
  );
  for (const shared of [
    "10.0.0.1",
    "172.20.0.3",
    "192.168.1.1",
    "100.64.0.9",
    "127.0.0.1",
    "::1",
    "fd00::1",
    "fe80::1",
  ])
    equal(
      [shared, visitorAddress(request({ "cf-connecting-ip": shared }))],
      [shared, null],
    );
  for (const open of ["172.32.0.1", "100.128.0.1", "11.0.0.1"])
    equal(visitorAddress(request({ "cf-connecting-ip": open })), open);
  equal(
    visitorAddress(request({ "cf-connecting-ip": "::ffff:203.0.113.7" })),
    "203.0.113.7",
  );
  // Changing address inside one IPv6 network does not help.
  equal(
    visitorAddress(request({ "cf-connecting-ip": "2001:db8:0:1::5" })),
    visitorAddress(request({ "cf-connecting-ip": "2001:db8:0:1:9:8:7:6" })),
  );
});

Deno.test(
  "the request limiter answers 429 and never fails closed",
  async () => {
    const status = async (result: unknown, headers = {}) =>
      (
        await overLimit(
          // deno-lint-ignore no-explicit-any
          { rpc: () => Promise.resolve(result) } as any,
          request(headers),
          "submit",
        )
      )?.status ?? null;
    equal(await status({ data: false, error: null }), 429);
    equal(await status({ data: true, error: null }), null);
    equal(await status({ data: null, error: { message: "x" } }), null);
  },
);

Deno.test(
  "the human check is off without a key and closed with one",
  async () => {
    const realFetch = globalThis.fetch;
    const calls: Record<string, unknown>[] = [];
    const check = async (token: unknown, answer?: unknown) => {
      globalThis.fetch = ((_url: string, init: RequestInit) => {
        calls.push(JSON.parse(String(init.body)));
        return answer
          ? Promise.resolve(Response.json(answer))
          : Promise.reject(new Error("offline"));
      }) as typeof fetch;
      return (await failedCaptcha(request(), token))?.status ?? null;
    };
    try {
      Deno.env.delete("TURNSTILE_SECRET_KEY");
      equal([await check(undefined), calls.length], [null, 0]);
      Deno.env.set("TURNSTILE_SECRET_KEY", "test-key");
      equal(
        [await check(undefined), await check({}), calls.length],
        [403, 403, 0],
      );
      equal(await check("t", { success: true, action: "team-id" }), null);
      equal(calls, [{ secret: "test-key", response: "t" }]);
      equal(await check("t", { success: true, action: "other" }), 403);
      equal(
        await check("t", {
          success: false,
          "error-codes": ["timeout-or-duplicate"],
        }),
        403,
      );
      equal(
        await check("t", {
          success: false,
          "error-codes": ["invalid-input-secret"],
        }),
        500,
      );
      equal(await check("t"), 503);
    } finally {
      globalThis.fetch = realFetch;
      Deno.env.delete("TURNSTILE_SECRET_KEY");
    }
  },
);

Deno.test("the website and the functions use one reference rule", async () => {
  const rule = async (path: string) => {
    const source = await Deno.readTextFile(new URL(path, import.meta.url));
    const from = source.indexOf("const REFERENCE_FORMATS");
    const to = source.indexOf("\n}\n", source.indexOf(".normalize(", from));
    if (from < 0 || to < 0) throw new Error(`rule not found in ${path}`);
    return source.slice(from, to).replace("export function", "function");
  };
  equal(
    await rule("../../../src/lib/registration/data.ts"),
    await rule("./validation.ts"),
  );
});
