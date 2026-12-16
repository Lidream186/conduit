import { asc, eq, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { comments, users } from '@/lib/db/schema';
import type { Comment } from '@/lib/types';

export async function listComments(
  articleId: number,
  viewerId: number | null,
): Promise<Comment[]> {
  const followingExpr =
    viewerId === null
      ? sql<number>`0`
      : sql<number>`exists (select 1 from follows where follows.follower_id = ${viewerId} and follows.following_id = ${comments.authorId})`;
  const rows = await db
    .select({
      id: comments.id,
      body: comments.body,
      createdAt: comments.createdAt,
      updatedAt: comments.updatedAt,
      authorId: users.id,
      authorUsername: users.username,
      authorBio: users.bio,
      authorImage: users.image,
      following: followingExpr,
    })
    .from(comments)
    .innerJoin(users, eq(comments.authorId, users.id))
    .where(eq(comments.articleId, articleId))
    .orderBy(asc(comments.id));

  return rows.map((row) => ({
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    body: row.body,
    author: {
      username: row.authorUsername,
      bio: row.authorBio ?? null,
      image: row.authorImage ?? null,
      following: Boolean(row.following),
    },
  }));
}

export async function commentWithAuthor(commentId: number): Promise<Comment | null> {
  const [row] = await db
    .select({
      id: comments.id,
      body: comments.body,
      createdAt: comments.createdAt,
      updatedAt: comments.updatedAt,
      authorId: users.id,
      authorUsername: users.username,
      authorBio: users.bio,
      authorImage: users.image,
    })
    .from(comments)
    .innerJoin(users, eq(comments.authorId, users.id))
    .where(eq(comments.id, commentId))
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    body: row.body,
    author: {
      username: row.authorUsername,
      bio: row.authorBio ?? null,
      image: row.authorImage ?? null,
      following: false,
    },
  };
}
