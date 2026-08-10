import { scryptSync, timingSafeEqual, randomBytes } from 'node:crypto';

/**
 * Password hashing, shared by the app and by `scripts/setup-admin.mjs`.
 *
 * A password is never stored anywhere — only a scrypt hash of it with a random
 * per-user salt, so a copy of the database does not hand anyone a login.
 */

const KEY_LENGTH = 64;

/** Returns `salt:hash`, both hex. */
export function hashPassword(
  password: string,
  salt = randomBytes(16).toString('hex')
): string {
  const derived = scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return `${salt}:${derived}`;
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  // timingSafeEqual throws on a length mismatch, so check that first.
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * Timing-safe check of a password against a stored `salt:hash`, so the response
 * time does not leak how much of the hash matched.
 */
export function verifyPassword(password: string, stored: string | undefined): boolean {
  if (!stored) return false;

  const [salt, expected] = stored.split(':');
  if (!salt || !expected) return false;

  try {
    const derived = scryptSync(password, salt, KEY_LENGTH).toString('hex');
    return safeEqual(derived, expected);
  } catch {
    return false;
  }
}
