import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

/**
 * Signed session cookie.
 *
 * The payload is signed, not encrypted — it holds only a username and an expiry,
 * nothing secret. Signing is what matters: it stops a visitor from forging a
 * session by editing the cookie. Never put anything confidential in here.
 */

export const SESSION_COOKIE = 'ft_session';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

export interface SessionPayload {
  username: string;
  /** Unix milliseconds. */
  exp: number;
}

function secret(): string | null {
  const value = process.env.AUTH_SECRET;
  // A short secret makes the signature cheap to brute force; refuse it outright.
  return value && value.length >= 32 ? value : null;
}

/**
 * True when sessions can actually be signed. The login form is hidden unless
 * this holds, so nobody types a password into a form that cannot sign them in.
 */
export function hasSigningKey(): boolean {
  return secret() !== null;
}

const toBase64Url = (input: string | Buffer) =>
  Buffer.from(input).toString('base64url');

function sign(payload: string, key: string): string {
  return createHmac('sha256', key).update(payload).digest('base64url');
}

export function createToken(username: string): string | null {
  const key = secret();
  if (!key) return null;

  const payload: SessionPayload = { username, exp: Date.now() + SESSION_TTL_MS };
  const encoded = toBase64Url(JSON.stringify(payload));
  return `${encoded}.${sign(encoded, key)}`;
}

/**
 * Returns the payload only when the signature verifies and the session is
 * still in date. Any tampering, and this returns null.
 */
export function verifyToken(token: string | undefined): SessionPayload | null {
  const key = secret();
  if (!key || !token) return null;

  const [encoded, signature] = token.split('.');
  if (!encoded || !signature) return null;

  const expected = sign(encoded, key);
  const given = Buffer.from(signature);
  const want = Buffer.from(expected);

  // Length check first: timingSafeEqual throws on a length mismatch.
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString()) as SessionPayload;
    if (typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
    if (typeof payload.username !== 'string' || !payload.username) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function startSession(username: string): Promise<boolean> {
  const token = createToken(username);
  if (!token) return false;

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true, // unreadable from JavaScript, so XSS cannot steal it
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  });
  return true;
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/** Current session for server components and server actions. */
export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifyToken(store.get(SESSION_COOKIE)?.value);
}
