import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { follows, users, type UserRow } from '@/lib/db/schema';
import type { Profile } from '@/lib/types';

export async function isFollowing(followerId: number | null, followingId: number): Promise<boolean> {
  if (followerId === null) return false;
  const [row] = await db
    .select({ value: sql<number>`count(*)` })
    .from(follows)
    .where(and(eq(follows.followerId, followerId), eq(follows.followingId, followingId)))
    .limit(1);
  return Number(row?.value ?? 0) > 0;
}

export function toProfile(user: UserRow, following: boolean): Profile {
  return {
    username: user.username,
    bio: user.bio ?? null,
    image: user.image ?? null,
    following,
  };
}

export async function findProfile(
  username: string,
  viewerId: number | null,
): Promise<{ user: UserRow; profile: Profile } | null> {
  const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1);
  if (!user) return null;
  return { user, profile: toProfile(user, await isFollowing(viewerId, user.id)) };
}

