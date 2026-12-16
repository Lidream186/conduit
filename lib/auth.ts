import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { SignJWT, jwtVerify } from 'jose';
import type { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { users, type UserRow } from '@/lib/db/schema';

const AUTH_COOKIE = 'conduit_token';
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;

function secretKey(): Uint8Array {
  const configured = process.env.JWT_SECRET;
  if (!configured) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET must be set in production');
    }
    return new TextEncoder().encode('conduit-local-development-secret-change-me');
  }
  return new TextEncoder().encode(configured);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signToken(userId: number): Promise<string> {
  return new SignJWT({ sub: String(userId), typ: 'conduit-session' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${TOKEN_TTL_SECONDS}s`)
    .sign(secretKey());
}

async function userIdFromToken(token: string): Promise<number | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (payload.typ !== 'conduit-session' || !payload.sub) return null;
    const id = Number(payload.sub);
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

function tokenFromRequest(request: NextRequest): string | null {
  const header = request.headers.get('authorization');
  if (header) {
    const match = header.match(/^(?:Token|Bearer)\s+(.+)$/i);
    if (match) return match[1].trim();
  }
  return request.cookies.get(AUTH_COOKIE)?.value ?? null;
}

/** Returns the signed-in user for either an API token or the session cookie. */
export async function getCurrentUser(request: NextRequest): Promise<UserRow | null> {
  const token = tokenFromRequest(request);
  if (!token) return null;
  const userId = await userIdFromToken(token);
  if (!userId) return null;
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return user ?? null;
}

export function setSessionCookie(
  response: NextResponse,
  token: string,
  request: NextRequest,
): void {
  response.cookies.set({
    name: AUTH_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(request),
    path: '/',
    maxAge: TOKEN_TTL_SECONDS,
  });
}

function isSecureRequest(request: NextRequest): boolean {
  const forwardedProto = request.headers.get('x-forwarded-proto');
  return forwardedProto === 'https' || (!forwardedProto && request.nextUrl.protocol === 'https:');
}

export function clearSessionCookie(response: NextResponse, request: NextRequest): void {
  response.cookies.set({
    name: AUTH_COOKIE,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(request),
    path: '/',
    maxAge: 0,
  });
}

export function serializeUser(user: UserRow, token: string) {
  return {
    username: user.username,
    email: user.email,
    token,
    bio: user.bio ?? null,
    image: user.image ?? null,
  };
}
