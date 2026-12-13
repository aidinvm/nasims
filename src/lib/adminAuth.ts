import crypto from "crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "nasims_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

function getAdminCredentials() {
  const email = (process.env.ADMIN_EMAIL || "vmnasims@gmail.com").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "NasimsCalgary2026!";
  const secret =
    process.env.ADMIN_SESSION_SECRET ||
    crypto
      .createHash("sha256")
      .update(`${email}:${password}:nasims-ca-salt-v1`)
      .digest("hex");
  return { email, password, secret };
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  if (aBuf.length !== bBuf.length) {
    // Compare against dummy buffer of same length to avoid timing leak
    crypto.timingSafeEqual(aBuf, Buffer.alloc(aBuf.length));
    return false;
  }
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export function verifyAdminCredentials(emailInput: string, passwordInput: string): boolean {
  const { email, password } = getAdminCredentials();
  const emailMatch = timingSafeEqualStr(emailInput.trim().toLowerCase(), email);
  const passMatch = timingSafeEqualStr(passwordInput, password);
  return emailMatch && passMatch;
}

export function createAdminSessionToken(): string {
  const { email, secret } = getAdminCredentials();
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ email, exp })).toString("base64url");
  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyAdminSessionToken(token: string | undefined): boolean {
  if (!token || !token.includes(".")) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;

  const { email, secret } = getAdminCredentials();
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  if (!timingSafeEqualStr(sig, expectedSig)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (parsed.email !== email) return false;
    if (typeof parsed.exp !== "number" || parsed.exp < Math.floor(Date.now() / 1000)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}

export const ADMIN_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_TTL_SECONDS,
};
