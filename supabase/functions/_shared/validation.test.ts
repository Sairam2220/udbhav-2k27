// Run with:  npx deno test supabase/functions/_shared/validation.test.ts
import {
  REGISTRATION_DEADLINE,
  REGISTRATION_DOMAIN_IDS,
  computeTeamFee,
  normalizeTransactionId,
  registrationClosed,
  validateRegistration,
} from "./validation.ts";

const PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

function registration(
  domainId = "aiml",
  problemStatementId = "UDB27-AIML-001",
  yearOfStudy = "2nd Year",
) {
  return {
    team: { teamName: "Test Team", teamSize: 4, domainId, problemStatementId },
    members: [1, 2, 3, 4].map((n) => ({
      memberNumber: n,
      fullName: `Member ${n}`,
      yearOfStudy,
      branch: "IT",
      registrationNumber: `REG00${n}`,
      email: `member${n}@example.com`,
      collegeType: "SRKR",
      collegeName: "",
      tshirtSize: "M",
      whatsappMobileNumber: n === 1 ? "9876543210" : "",
      alternateMobileNumber: n === 1 ? "9876543211" : "",
    })),
    payment: {
      transactionId: "412345678901",
      screenshotBase64: PNG,
      screenshotMime: "image/png",
    },
  };
}

function expectErrors(body: unknown, pattern: RegExp | null) {
  // deno-lint-ignore no-explicit-any
  const result = validateRegistration(body as any) as any;
  const errors: string[] = result.errors ?? [];
  const ok = pattern
    ? errors.some((e) => pattern.test(e))
    : errors.length === 0;
  if (!ok) throw new Error(`Unexpected result: ${JSON.stringify(errors)}`);
}

Deno.test("accepts a valid registration", () =>
  expectErrors(registration(), null),
);

Deno.test("requires every member's own T-shirt size", () => {
  const body = registration();
  body.members[2]!.tshirtSize = "";
  expectErrors(body, /^AVENGER-3: select a T-shirt size/);
  body.members[2]!.tshirtSize = "XXXL";
  expectErrors(body, /^AVENGER-3: select a T-shirt size/);
});

Deno.test("accepts a 1st Year team on the First-Year track", () =>
  expectErrors(registration("first-year", "UDB27-FY-001", "1st Year"), null),
);

Deno.test("refuses other years on the First-Year track", () =>
  expectErrors(registration("first-year", "UDB27-FY-001"), /1st Year teams/),
);

Deno.test("refuses a problem statement from another domain", () =>
  expectErrors(registration("aiml", "UDB27-IOT-001"), /problemStatement/i),
);

Deno.test("refuses an unknown domain", () =>
  expectErrors(registration("nope"), /domainId/),
);

Deno.test("accepts exactly the five event domains", () => {
  expectErrors(registration("aiml", "UDB27-AIML-001"), null);
  expectErrors(registration("iot", "UDB27-IOT-001"), null);
  expectErrors(registration("cyber", "UDB27-CYBER-001"), null);
  expectErrors(registration("web", "UDB27-WEB-001"), null);
  expectErrors(registration("first-year", "UDB27-FY-001", "1st Year"), null);
  if (REGISTRATION_DOMAIN_IDS.length !== 5) throw new Error("Not five domains");
});

Deno.test("refuses Healthcare registrations", () => {
  expectErrors(registration("hma", "UDB27-HMA-001"), /domainId/);
  expectErrors(registration("aiml", "UDB27-HMA-001"), /problemStatement/i);
});

Deno.test("refuses the same registration number twice", () => {
  const body = registration();
  body.members[2]!.registrationNumber = body.members[1]!.registrationNumber;
  expectErrors(body, /registration/i);
});

Deno.test("closes right after 11:59 PM IST on 10 February 2027", () => {
  const deadline = Date.parse(REGISTRATION_DEADLINE);
  if (new Date(deadline).toISOString() !== "2027-02-10T18:29:59.000Z") {
    throw new Error("Deadline is not 10 February 2027, 11:59 PM IST");
  }
  if (registrationClosed(deadline)) throw new Error("Closed too early");
  if (!registrationClosed(deadline + 1000)) throw new Error("Still open");
});

Deno.test("Round 1 fee is ₹50 per member", () => {
  const fees = [4, 5, 6].map(computeTeamFee);
  if (fees.join() !== "200,250,300") throw new Error(fees.join());
});

const reference = (transactionId: string) => {
  const body = registration();
  body.payment.transactionId = transactionId;
  return body;
};

Deno.test("accepts UPI, IMPS, NEFT and RTGS references", () => {
  for (const good of [
    "412345678901", // UPI or IMPS
    "SBIN322123456789", // NEFT
    "N123456789012345", // NEFT, one bank letter
    "HDFCH23012345678", // NEFT
    "AXISCN0123456789", // NEFT
    "SBIN1241231234567", // NEFT, 17 characters
    "SBINN2412312345678", // NEFT, 18 characters
    "HDFCN52027011012345678", // NEFT, 22 characters
    "SBINR52027011012345678", // RTGS
    "012345678901", // UPI, starting with zero
  ]) {
    expectErrors(reference(good), null);
    expectErrors(reference(` ${good.toLowerCase()} `), null);
  }
});

Deno.test("refuses anything that is not a bank reference", () => {
  for (const bad of [
    "",
    "   ",
    "abcd996",
    "my payment done 1",
    "MYPAYMENTDONE123",
    "UTR4123456789012",
    "41234567890",
    "4123456789012",
    "000000000000",
    "SBIN32212345678",
    "SBINR5202701101234567890",
    "T2701101234567890123456", // app transaction ID, not the UTR
    "౪౧౨౩౪౫౬౭౮౯౦౧",
    "4".repeat(200),
  ])
    expectErrors(reference(bad), /^transactionId: enter the UTR/);
});

Deno.test("every way of typing one reference is stored the same", () => {
  for (const typed of [
    "412345678901",
    "4123 4567 8901",
    "4123-4567-8901",
    "4123\u20134567\u20118901",
    "4123.4567/8901",
    "4123\u200b45678901",
    "４１２３45678901",
    "UTR: 412345678901",
    "UPI Ref No 412345678901",
    "utr no. 412345678901",
  ]) {
    const saved = validateRegistration(reference(typed)).normalized?.payment;
    if (saved?.transactionId !== "412345678901")
      throw new Error(`${typed}: ${saved?.transactionId}`);
  }
  for (const typed of ["sbin-3221 23456789", "UTR No: SBIN322123456789"])
    if (normalizeTransactionId(typed) !== "SBIN322123456789")
      throw new Error(`${typed}: ${normalizeTransactionId(typed)}`);
});
