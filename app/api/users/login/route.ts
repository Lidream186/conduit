import { eq } from 'drizzle-orm';
import { NextResponse, type NextRequest } from 'next/server';
import { serializeUser, setSessionCookie, signToken, verifyPassword } from '@/lib/auth';
import { db, ensureDatabase } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { errorResponse, isBlank, isValidEmail, readJsonObject } from '@/lib/http';

export async function POST(request: NextRequest) {
  await ensureDatabase();
  const body = await readJsonObject(request);
  const input = (body?.user ?? {}) as Record<string, unknown>;
  const errors: Record<string, string[]> = {};

  if (isBlank(input.email)) {
    errors.email = ["can't be blank"];
  } else if (!isValidEmail(input.email)) {
    errors.email = ['is invalid'];
  }
  if (isBlank(input.password)) {
    errors.password = ["can't be blank"];
  }
  if (Object.keys(errors).length > 0) return errorResponse(422, errors);

  const email = String(input.email).trim();
  const password = String(input.password);
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return errorResponse(401, { credentials: ['invalid'] });
  }

  const token = await signToken(user.id);
  const response = NextResponse.json({ user: serializeUser(user, token) });
  setSessionCookie(response, token, request);
  return response;
}

