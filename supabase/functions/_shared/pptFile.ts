// UDBHAV 2K27 — is this really a PowerPoint file? Decided from the content, not
// from the name or the type the browser reports.

export const PPT_TYPES = {
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ppt: "application/vnd.ms-powerpoint",
} as const;
export type PptExtension = keyof typeof PPT_TYPES;

const MAX_TYPES_XML = 2 * 1024 * 1024;

export async function isPowerPoint(
  bytes: Uint8Array<ArrayBuffer>,
  extension: PptExtension,
): Promise<boolean> {
  try {
    return extension === "pptx" ? await isPptx(bytes) : isPpt(bytes);
  } catch {
    // A damaged or crafted file that cannot be read.
    return false;
  }
}

/** A ZIP whose own content list names a PowerPoint presentation, no macros. */
async function isPptx(bytes: Uint8Array<ArrayBuffer>): Promise<boolean> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== 0x04034b50) return false;
  // The end record is at the very end, before a comment of up to 64 KB.
  let end = bytes.length - 22;
  const stop = Math.max(0, end - 0xffff);
  while (end >= stop && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < stop) return false;
  const entries = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const names = new Set<string>();
  let types: { method: number; size: number; offset: number } | null = null;
  for (let i = 0; i < entries; i++) {
    if (view.getUint32(at, true) !== 0x02014b50) return false;
    const length = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(
      bytes.subarray(at + 46, at + 46 + length),
    );
    names.add(name);
    if (name === "[Content_Types].xml")
      types = {
        method: view.getUint16(at + 10, true),
        size: view.getUint32(at + 20, true),
        offset: view.getUint32(at + 42, true),
      };
    at +=
      46 +
      length +
      view.getUint16(at + 30, true) +
      view.getUint16(at + 32, true);
  }
  if (!types || !names.has("ppt/presentation.xml")) return false;
  if ([...names].some((n) => /vbaProject\.bin$/i.test(n))) return false;
  if (view.getUint32(types.offset, true) !== 0x04034b50) return false;
  const start =
    types.offset +
    30 +
    view.getUint16(types.offset + 26, true) +
    view.getUint16(types.offset + 28, true);
  const data = bytes.subarray(start, start + types.size);
  const xml =
    types.method === 0
      ? new TextDecoder().decode(data.subarray(0, MAX_TYPES_XML))
      : types.method === 8
        ? await inflate(data)
        : "";
  return xml.includes(`${PPT_TYPES.pptx}.main+xml`);
}

async function inflate(data: Uint8Array<ArrayBuffer>): Promise<string> {
  const reader = new Blob([data])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"))
    .getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text;
    size += value.byteLength;
    if (size > MAX_TYPES_XML) {
      await reader.cancel();
      return "";
    }
    text += decoder.decode(value, { stream: true });
  }
}

/** An older Office file whose directory holds a PowerPoint document. */
function isPpt(bytes: Uint8Array): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (
    view.getUint32(0, false) !== 0xd0cf11e0 ||
    view.getUint32(4, false) !== 0xa1b11ae1
  )
    return false;
  const shift = view.getUint16(30, true);
  if (shift !== 9 && shift !== 12) return false;
  const size = 1 << shift;
  const offset = (sector: number) => (sector + 1) * size;
  // Sector numbers of the allocation table: 109 fit in the header, which is
  // enough for a 7 MB file. A larger one continues in a chain of sectors.
  const table: number[] = [];
  for (let i = 0; i < 109; i++) table.push(view.getUint32(76 + i * 4, true));
  let more = view.getUint32(68, true);
  for (
    let left = view.getUint32(72, true);
    left > 0 && more < 0xfffffffa;
    left--
  ) {
    if (table.length > 100_000) return false;
    for (let i = 0; i < size / 4 - 1; i++)
      table.push(view.getUint32(offset(more) + i * 4, true));
    more = view.getUint32(offset(more) + size - 4, true);
  }
  const names = new Set<string>();
  let sector = view.getUint32(48, true);
  for (let step = 0; step < 4096 && sector < 0xfffffffa; step++) {
    for (let at = offset(sector); at < offset(sector) + size; at += 128) {
      const length = view.getUint16(at + 64, true);
      if (length < 2 || length > 64) continue;
      names.add(
        new TextDecoder("utf-16le").decode(bytes.subarray(at, at + length - 2)),
      );
    }
    const part = table[Math.floor(sector / (size / 4))]!;
    sector = view.getUint32(offset(part) + (sector % (size / 4)) * 4, true);
  }
  return (
    names.has("PowerPoint Document") &&
    !names.has("WordDocument") &&
    !names.has("Workbook")
  );
}
