import { and, eq, ne } from 'drizzle-orm';
import { NextResponse, type NextRequest } from 'next/server';
import {
  getCurrentUser,
  hashPassword,
  serializeUser,
  signToken,
} from '@/lib/auth';
import { db, ensureDatabase } from '@/lib/db';
import { users } from '@/lib/db/schema';
import {
  errorResponse,
  isBlank,
  isValidEmail,
  normalizeNullableText,
  readJsonObject,
  unauthorized,
} from '@/lib/http';

export async function GET(request: NextRequest) {
  await ensureDatabase();
  const user = await getCurrentUser(request);
  if (!user) return unauthorized();
  const token = await signToken(user.id);
  return NextResponse.json({ user: serializeUser(user, token) });
}

export async function PUT(request: NextRequest) {
  await ensureDatabase();
  const current = await getCurrentUser(request);
  if (!current) return unauthorized();

  const body = await readJsonObject(request);
  const input = (body?.user ?? {}) as Record<string, unknown>;
  const has = (key: string) => Object.prototype.hasOwnProperty.call(input, key);
  const errors: Record<string, string[]> = {};

  if (has('username') && isBlank(input.username)) {
    errors.username = ["can't be blank"];
  }
  if (has('email')) {
    if (isBlank(input.email)) errors.email = ["can't be blank"];
    else if (!isValidEmail(input.email)) errors.email = ['is invalid'];
  }
  if (has('password')) {
    if (isBlank(input.password)) {
      errors.password = ["can't be blank"];
    } else if (typeof input.password !== 'string' || input.password.length < 8) {
      errors.password = ['is too short (minimum is 8 characters)'];
    } else if (input.password.length > 64) {
      errors.password = ['is too long (maximum is 64 characters)'];
    }
  }
  if (Object.keys(errors).length > 0) return errorResponse(422, errors);

  const updates: Partial<typeof users.$inferInsert> = {};
  if (has('username')) updates.username = String(input.username).trim();
  if (has('email')) updates.email = String(input.email).trim();
  if (has('password')) updates.passwordHash = await hashPassword(String(input.password));
  if (has('bio')) updates.bio = normalizeNullableText(input.bio);
  if (has('image')) updates.image = normalizeNullableText(input.image);

  if (updates.username) {
    const [taken] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.username, updates.username), ne(users.id, current.id)))
      .limit(1);
    if (taken) return errorResponse(409, { username: ['has already been taken'] });
  }
  if (updates.email) {
    const [taken] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, updates.email), ne(users.id, current.id)))
      .limit(1);
    if (taken) return errorResponse(409, { email: ['has already been taken'] });
  }

  if (Object.keys(updates).length > 0) {
    await db.update(users).set(updates).where(eq(users.id, current.id));
  }
  const [updated] = await db.select().from(users).where(eq(users.id, current.id)).limit(1);
  const token = await signToken(updated.id);
  return NextResponse.json({ user: serializeUser(updated, token) });
}

