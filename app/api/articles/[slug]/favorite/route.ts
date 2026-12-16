import { NextResponse, type NextRequest } from 'next/server';
import { findArticleBySlug, findArticleId } from '@/lib/articles';
import { getCurrentUser } from '@/lib/auth';
import { db, ensureDatabase } from '@/lib/db';
import { favorites } from '@/lib/db/schema';
import { and, eq } from 'drizzle-orm';
import { notFound, unauthorized } from '@/lib/http';

async function setFavorite(request: NextRequest, slug: string, favorited: boolean) {
  await ensureDatabase();
  const viewer = await getCurrentUser(request);
  if (!viewer) return unauthorized();
  const articleId = await findArticleId(slug);
  if (!articleId) return notFound('article');

  if (favorited) {
    await db
      .insert(favorites)
      .values({ userId: viewer.id, articleId })
      .onConflictDoNothing();
  } else {
    await db
      .delete(favorites)
      .where(and(eq(favorites.userId, viewer.id), eq(favorites.articleId, articleId)));
  }
  const article = await findArticleBySlug(slug, viewer.id);
  return NextResponse.json({ article });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  return setFavorite(request, slug, true);
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  return setFavorite(request, slug, false);
}

