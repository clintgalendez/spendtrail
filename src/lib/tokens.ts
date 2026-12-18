import { createHash, randomBytes } from "node:crypto";

/** A new webhook bearer token. Shown once at onboarding; only its hash is stored. */
export const generateToken = (): string => `st_${randomBytes(32).toString("base64url")}`;

/** SHA-256 hex digest. Tokens are high-entropy, so a fast unsalted hash is sufficient. */
export const hashToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

/** The token from an `Authorization: Bearer <token>` header, or null. */
export function bearerToken(header: string | null): string | null {
  const match = header?.match(/^Bearer\s+(\S+)$/i);
  return match?.[1] ?? null;
}
