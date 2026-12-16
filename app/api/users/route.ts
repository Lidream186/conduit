import { eq } from 'drizzle-orm';
import { NextResponse, type NextRequest } from 'next/server';
import {
  hashPassword,
  serializeUser,
  setSessionCookie,
  signToken,
} from '@/lib/auth';
import { db, ensureDatabase } from '@/lib/db';
import { users } from '@/lib/db/schema';
import { errorResponse, isBlank, isValidEmail, readJsonObject } from '@/lib/http';

export async function POST(request: NextRequest) {
  await ensureDatabase();
  const body = await readJsonObject(request);
  const input = (body?.user ?? {}) as Record<string, unknown>;
  const errors: Record<string, string[]> = {};

  if (isBlank(input.username)) {
    errors.username = ["can't be blank"];
  }
  if (isBlank(input.email)) {
    errors.email = ["can't be blank"];
  } else if (!isValidEmail(input.email)) {
    errors.email = ['is invalid'];
  }
  if (isBlank(input.password)) {
    errors.password = ["can't be blank"];
  } else if (typeof input.password !== 'string' || input.password.length < 8) {
    errors.password = ['is too short (minimum is 8 characters)'];
  }
  if (Object.keys(errors).length > 0) return errorResponse(422, errors);

  const username = String(input.username).trim();
  const email = String(input.email).trim();
  const password = String(input.password);

  const [sameUsername] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, username))
    .limit(1);
  if (sameUsername) return errorResponse(409, { username: ['has already been taken'] });

  const [sameEmail] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (sameEmail) return errorResponse(409, { email: ['has already been taken'] });

  try {
    const [user] = await db
      .insert(users)
      .values({
        username,
        email,
        passwordHash: await hashPassword(password),
        bio: null,
        image: null,
      })
      .returning();
    const token = await signToken(user.id);
    const response = NextResponse.json({ user: serializeUser(user, token) }, { status: 201 });
    setSessionCookie(response, token, request);
    return response;
  } catch {
    return errorResponse(409, { username: ['has already been taken'] });
  }
}

