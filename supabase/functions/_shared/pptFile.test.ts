import { isPowerPoint } from "./pptFile.ts";
import { paymentState, readTeamId } from "./pptSubmission.ts";

const file = (name: string) =>
  Deno.readFileSync(
    new URL(`../../../tests/support/files/${name}`, import.meta.url),
  );
const check = (name: string, got: unknown, want: unknown) => {
  if (got !== want) throw new Error(`${name}: ${got}, expected ${want}`);
};

Deno.test("only genuine PowerPoint content is accepted", async () => {
  for (const [name, ext, want] of [
    ["deck.pptx", "pptx", true],
    ["deck.ppt", "ppt", true],
    ["deck.pptx", "ppt", false],
    ["deck.ppt", "pptx", false],
    ["letter.docx", "pptx", false],
    ["letter.doc", "ppt", false],
  ] as const)
    check(`${name} as ${ext}`, await isPowerPoint(file(name), ext), want);
});

Deno.test("damaged files are refused without an exception", async () => {
  for (const [name, ext] of [
    ["deck.pptx", "pptx"],
    ["deck.ppt", "ppt"],
  ] as const) {
    const bytes = file(name);
    for (const size of [0, 1, 8, 30, 511, 512, 600, 5000])
      check(
        `${name} cut to ${size}`,
        await isPowerPoint(bytes.subarray(0, size), ext),
        false,
      );
    // Damaged bytes anywhere may give either answer, never a crash or a hang.
    for (let i = 0; i < 300; i++) {
      const copy = bytes.slice();
      for (let k = 0; k < 40; k++)
        copy[(i * 7919 + k * 104729) % copy.length] = (i * 31 + k) & 255;
      await isPowerPoint(copy, ext);
    }
  }
});

Deno.test("Team IDs and payment states", () => {
  check("ID", readTeamId(" udb27-t-1001 "), "UDB27-T-1001");
  for (const bad of ["", "UDB27-T-%", "UDB27-T-12", null, {}, 5])
    check(`ID ${bad}`, readTeamId(bad), null);
  check("approved", paymentState("approved"), "approved");
  check("under review", paymentState("under_review"), "pending");
  check("unknown", paymentState(undefined), "pending");
});
