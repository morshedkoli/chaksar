import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { SESSION_COOKIE, verifyToken } from './lib/auth/session';

/**
 * Gate for the admin area.
 *
 * This is the first line of defence, not the only one: the admin page checks
 * the session again server-side. Next's own docs warn that a matcher change or
 * a moved route can silently drop proxy coverage, so the page must not rely on
 * this alone.
 */
export function proxy(request: NextRequest) {
  const session = verifyToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (session) return NextResponse.next();

  const loginUrl = new URL('/login', request.url);
  // Remember where they were headed so login can send them back.
  loginUrl.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Both forms listed so the bare /admin route can never fall outside the gate.
  matcher: ['/admin', '/admin/:path*'],
};
