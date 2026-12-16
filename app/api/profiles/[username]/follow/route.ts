import { and, eq } from 'drizzle-orm';
import { NextResponse, type NextRequest } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { db, ensureDatabase } from '@/lib/db';
import { follows } from '@/lib/db/schema';
import { notFound, unauthorized } from '@/lib/http';
import { findProfile } from '@/lib/profiles';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ username: string }> },
) {
  await ensureDatabase();
  const viewer = await getCurrentUser(request);
  if (!viewer) return unauthorized();
  const { username } = await context.params;
  const found = await findProfile(username, viewer.id);
  if (!found) return notFound('profile');

  await db
    .insert(follows)
    .values({ followerId: viewer.id, followingId: found.user.id })
    .onConflictDoNothing();
  return NextResponse.json({ profile: { ...found.profile, following: true } });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ username: string }> },
) {
  await ensureDatabase();
  const viewer = await getCurrentUser(request);
  if (!viewer) return unauthorized();
  const { username } = await context.params;
  const found = await findProfile(username, viewer.id);
  if (!found) return notFound('profile');

  await db
    .delete(follows)
    .where(and(eq(follows.followerId, viewer.id), eq(follows.followingId, found.user.id)));
  return NextResponse.json({ profile: { ...found.profile, following: false } });
}

