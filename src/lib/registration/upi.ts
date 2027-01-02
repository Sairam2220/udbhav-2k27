import { encode } from "uqr";

/**
 * The UPI account that receives the fees. Set by the organisers in
 * VITE_PAYMENT_UPI_ID and VITE_PAYMENT_UPI_NAME, never in the code.
 */
export function getUpiPayee(): { id: string; name: string } | null {
  const id = (
    (import.meta.env.VITE_PAYMENT_UPI_ID as string | undefined) ?? ""
  ).trim();
  const name = (
    (import.meta.env.VITE_PAYMENT_UPI_NAME as string | undefined) ?? ""
  ).trim();
  return /^[\w.-]{2,}@[a-z][\w.-]+$/i.test(id) && name ? { id, name } : null;
}

/** A standard UPI payment request with the amount and the Team ID filled in. */
export function upiLink(
  payee: { id: string; name: string },
  amount: number,
  note: string,
): string {
  const fields = {
    pa: payee.id,
    pn: payee.name,
    mc: "0000",
    mode: "02",
    purpose: "00",
    am: amount.toFixed(2),
    cu: "INR",
    tn: note,
  };
  return (
    "upi://pay?" +
    Object.entries(fields)
      // The @ stays as it is: some UPI apps do not accept it encoded.
      .map(([k, v]) => `${k}=${encodeURIComponent(v).replace("%40", "@")}`)
      .join("&")
  );
}

/** The QR code as one SVG path, with the empty border that scanners need. */
export function qrPath(text: string): { size: number; path: string } {
  const { size, data } = encode(text, { ecc: "M", border: 4 });
  const path = data
    .flatMap((row, y) =>
      row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : "")),
    )
    .join("");
  return { size, path };
}
