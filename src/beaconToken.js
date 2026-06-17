import crypto from "node:crypto";

const b64 = (v) => Buffer.from(v).toString("base64url");

/**
 * Mints a short-lived HS256 JWT for Unbroker Beacon. This is the exact token
 * shape Beacon expects: a plain HS256 token signed with the project's JWT
 * secret, carrying per-channel `permissions`. See https://unbroker.cloud/docs/beacon
 *
 * @param {string} sub          Subject — who the token is for (any stable id).
 * @param {{subscribe?: string[], publish?: string[]}} permissions
 *                              Channel patterns (prefix-matched) this token grants.
 * @param {string} secret       The project's BEACON_JWT_SECRET.
 * @param {number} ttl          Lifetime in seconds (default 1h).
 */
export function mintBeaconToken(sub, permissions, secret, ttl = 3600) {
  const header = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const now = Math.floor(Date.now() / 1000);
  const body = b64(JSON.stringify({ sub, permissions, iat: now, exp: now + ttl }));
  const sig = crypto
    .createHmac("sha256", secret)
    .update(header + "." + body)
    .digest("base64url");
  return header + "." + body + "." + sig;
}
