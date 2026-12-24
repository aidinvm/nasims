import crypto from "crypto";

function getVipSecret(): string {
  return (
    process.env.VIP_ACCESS_SECRET?.trim() ||
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    crypto
      .createHash("sha256")
      .update(`${process.env.ADMIN_PASSWORD || "NasimsCalgary2026!"}:nasims-vip-v1`)
      .digest("hex")
  );
}

/**
 * Creates a deterministic, cryptographically signed per-drop VIP early-access token
 * so VIP email links unlock ordering 1 full hour before the public release.
 */
export function createVipAccessToken(dropId: string): string {
  const cleanId = dropId.trim();
  const sig = crypto
    .createHmac("sha256", getVipSecret())
    .update(`vip:${cleanId}`)
    .digest("hex")
    .slice(0, 16);
  return `${cleanId}.${sig}`;
}

export function verifyVipAccessToken(
  dropId: string,
  token: string | undefined | null
): boolean {
  if (!token || !dropId) return false;
  const expected = createVipAccessToken(dropId);
  const aBuf = Buffer.from(token.trim(), "utf8");
  const bBuf = Buffer.from(expected, "utf8");
  if (aBuf.length !== bBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export function buildVipAccessUrl(dropId: string, origin = "https://nasims.ca"): string {
  const token = createVipAccessToken(dropId);
  return `${origin}/?vip=${encodeURIComponent(token)}`;
}
