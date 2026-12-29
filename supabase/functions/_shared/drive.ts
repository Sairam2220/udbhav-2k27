// UDBHAV 2K27 — PPT files in the organisers' Google Drive.
//
// Uses one organiser account through OAuth with the drive.file permission: this
// project can reach only the files and the folder it created itself, nothing
// else in that Drive. The three secrets stay in the Edge Function:
//   GOOGLE_DRIVE_CLIENT_ID, GOOGLE_DRIVE_CLIENT_SECRET, GOOGLE_DRIVE_REFRESH_TOKEN
// Nothing is ever shared by this code, and a public folder is refused.

const API = "https://www.googleapis.com/drive/v3/files";
const UPLOAD =
  "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,size,permissions(type)";
const FOLDER_NAME = "UDBHAV 2K27 PPT Submissions";
const FOLDER_TYPE = "application/vnd.google-apps.folder";

const env = (name: string) => (Deno.env.get(name) ?? "").trim();
const credentials = () => ({
  client_id: env("GOOGLE_DRIVE_CLIENT_ID"),
  client_secret: env("GOOGLE_DRIVE_CLIENT_SECRET"),
  refresh_token: env("GOOGLE_DRIVE_REFRESH_TOKEN"),
});
export const driveConfigured = () =>
  Object.values(credentials()).every(Boolean);

/** The message is written for an admin and never holds a secret. */
export class DriveError extends Error {}

let token: { value: string; until: number } | null = null;
async function accessToken(): Promise<string> {
  if (token && token.until > Date.now()) return token.value;
  if (!driveConfigured())
    throw new DriveError("The Google Drive secrets are not set.");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      ...credentials(),
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token)
    throw new DriveError(
      body.error === "invalid_grant"
        ? "Google no longer accepts the refresh token. Create a new one."
        : `Google refused the sign-in (${String(body.error ?? res.status).slice(0, 60)}).`,
    );
  token = {
    value: body.access_token,
    until: Date.now() + (Number(body.expires_in ?? 3600) - 120) * 1000,
  };
  return token.value;
}

async function call(url: string, init: RequestInit = {}, ms = 20_000) {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${await accessToken()}`);
  const res = await fetch(url, {
    ...init,
    headers,
    signal: AbortSignal.timeout(ms),
  });
  if (res.status === 401) token = null;
  return res;
}
async function failure(res: Response, what: string): Promise<DriveError> {
  const body = await res.json().catch(() => null);
  const reason = body?.error?.errors?.[0]?.reason ?? res.status;
  return new DriveError(
    reason === "storageQuotaExceeded"
      ? "The Google Drive is full."
      : `${what} (${String(reason).slice(0, 60)}).`,
  );
}

/** Anyone with the link, or a whole organisation, could open it. */
const isPublic = (file: { permissions?: { type: string }[] }) =>
  (file.permissions ?? []).some(
    (p) => p.type === "anyone" || p.type === "domain",
  );

/** Check the folder, or create it when there is none yet. Returns its ID. */
export async function ensureFolder(folderId: string | null): Promise<string> {
  if (folderId) {
    const res = await call(
      `${API}/${encodeURIComponent(folderId)}?fields=id,trashed,permissions(type)`,
    );
    if (res.ok) {
      const folder = await res.json();
      if (isPublic(folder))
        throw new DriveError(
          "The Drive folder is shared publicly. Change its sharing to Restricted.",
        );
      if (!folder.trashed) return folder.id;
    } else if (res.status !== 404)
      throw await failure(res, "Google Drive did not answer correctly");
  }
  const res = await call(`${API}?fields=id`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: FOLDER_TYPE }),
  });
  if (!res.ok) throw await failure(res, "The Drive folder was not created");
  return (await res.json()).id;
}

/** Store a file. Returns its ID only after Drive confirmed every byte. */
export async function uploadToDrive(
  folderId: string,
  name: string,
  type: string,
  bytes: Uint8Array<ArrayBuffer>,
): Promise<string> {
  const start = await call(UPLOAD, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Upload-Content-Type": type,
      "X-Upload-Content-Length": String(bytes.byteLength),
    },
    body: JSON.stringify({ name, parents: [folderId], mimeType: type }),
  });
  const session = start.headers.get("location");
  if (!start.ok || !session)
    throw await failure(start, "Google Drive refused the upload");
  await start.body?.cancel();
  const res = await call(
    session,
    { method: "PUT", headers: { "Content-Type": type }, body: bytes },
    100_000,
  );
  if (!res.ok) throw await failure(res, "The upload did not finish");
  const file = await res.json();
  if (!file.id) throw new DriveError("Google Drive returned no file ID.");
  if (Number(file.size) !== bytes.byteLength || isPublic(file)) {
    await deleteFromDrive(file.id);
    throw new DriveError(
      isPublic(file)
        ? "The Drive folder is shared publicly. Change its sharing to Restricted."
        : "Google Drive stored an incomplete file.",
    );
  }
  return file.id;
}

export async function openDriveFile(
  id: string,
): Promise<ReadableStream<Uint8Array>> {
  const res = await call(
    `${API}/${encodeURIComponent(id)}?alt=media`,
    {},
    100_000,
  );
  if (!res.ok || !res.body)
    throw await failure(res, "Google Drive could not open the file");
  return res.body;
}

export async function deleteFromDrive(id: string): Promise<void> {
  try {
    const res = await call(`${API}/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await res.body?.cancel();
    if (!res.ok) console.error("drive cleanup failed", id, res.status);
  } catch (err) {
    console.error("drive cleanup failed", id, err);
  }
}
