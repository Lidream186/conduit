import { and, eq } from 'drizzle-orm';
import { NextResponse, type NextRequest } from 'next/server';
import { findArticleId } from '@/lib/articles';
import { getCurrentUser } from '@/lib/auth';
import { db, ensureDatabase } from '@/lib/db';
import { comments } from '@/lib/db/schema';
import { errorResponse, notFound, unauthorized } from '@/lib/http';

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ slug: string; id: string }> },
) {
  await ensureDatabase();
  const viewer = await getCurrentUser(request);
  if (!viewer) return unauthorized();
  const { slug, id } = await context.params;
  const articleId = await findArticleId(slug);
  if (!articleId) return notFound('article');
  const commentId = Number.parseInt(id, 10);
  if (!Number.isInteger(commentId)) return notFound('comment');
  const [comment] = await db
    .select({ id: comments.id, authorId: comments.authorId })
    .from(comments)
    .where(and(eq(comments.id, commentId), eq(comments.articleId, articleId)))
    .limit(1);
  if (!comment) return notFound('comment');
  if (comment.authorId !== viewer.id) return errorResponse(403, { comment: ['forbidden'] });
  await db.delete(comments).where(eq(comments.id, commentId));
  return new NextResponse(null, { status: 204 });
}

