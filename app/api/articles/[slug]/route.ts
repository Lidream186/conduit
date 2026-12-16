import { eq } from 'drizzle-orm';
import { NextResponse, type NextRequest } from 'next/server';
import { findArticleBySlug, replaceArticleTags } from '@/lib/articles';
import { getCurrentUser } from '@/lib/auth';
import { db, ensureDatabase } from '@/lib/db';
import { articleTags, articles, comments, favorites } from '@/lib/db/schema';
import {
  errorResponse,
  isBlank,
  notFound,
  readJsonObject,
  unauthorized,
} from '@/lib/http';
import { createUniqueSlug } from '@/lib/slug';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  await ensureDatabase();
  const { slug } = await context.params;
  const viewer = await getCurrentUser(request);
  const article = await findArticleBySlug(slug, viewer?.id ?? null);
  if (!article) return notFound('article');
  return NextResponse.json({ article });
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  await ensureDatabase();
  const viewer = await getCurrentUser(request);
  if (!viewer) return unauthorized();
  const { slug } = await context.params;
  const [current] = await db
    .select({
      id: articles.id,
      authorId: articles.authorId,
      title: articles.title,
      slug: articles.slug,
      description: articles.description,
      body: articles.body,
    })
    .from(articles)
    .where(eq(articles.slug, slug))
    .limit(1);
  if (!current) return notFound('article');
  if (current.authorId !== viewer.id) return errorResponse(403, { article: ['forbidden'] });

  const body = await readJsonObject(request);
  const input = (body?.article ?? {}) as Record<string, unknown>;
  const errors: Record<string, string[]> = {};
  if (Object.prototype.hasOwnProperty.call(input, 'title') && isBlank(input.title)) {
    errors.title = ["can't be blank"];
  }
  if (Object.prototype.hasOwnProperty.call(input, 'description') && isBlank(input.description)) {
    errors.description = ["can't be blank"];
  }
  if (Object.prototype.hasOwnProperty.call(input, 'body') && isBlank(input.body)) {
    errors.body = ["can't be blank"];
  }
  if (input.tagList !== undefined && !Array.isArray(input.tagList)) {
    errors.tagList = ['is invalid'];
  }
  if (Object.keys(errors).length > 0) return errorResponse(422, errors);

  const title = input.title !== undefined ? String(input.title).trim() : current.title;
  const nextSlug =
    title !== current.title ? await createUniqueSlug(title, current.id) : current.slug;
  await db
    .update(articles)
    .set({
      title,
      description:
        input.description !== undefined ? String(input.description).trim() : current.description,
      body: input.body !== undefined ? String(input.body).trim() : current.body,
      slug: nextSlug,
      updatedAt: new Date(),
    })
    .where(eq(articles.id, current.id));

  if (input.tagList !== undefined) {
    const tagList = (input.tagList as unknown[]).filter(
      (tag): tag is string => typeof tag === 'string',
    );
    await replaceArticleTags(current.id, tagList);
  }

  const article = await findArticleBySlug(nextSlug, viewer.id);
  return NextResponse.json({ article });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  await ensureDatabase();
  const viewer = await getCurrentUser(request);
  if (!viewer) return unauthorized();
  const { slug } = await context.params;
  const [current] = await db
    .select({ id: articles.id, authorId: articles.authorId })
    .from(articles)
    .where(eq(articles.slug, slug))
    .limit(1);
  if (!current) return notFound('article');
  if (current.authorId !== viewer.id) return errorResponse(403, { article: ['forbidden'] });

  await db.delete(comments).where(eq(comments.articleId, current.id));
  await db.delete(favorites).where(eq(favorites.articleId, current.id));
  await db.delete(articleTags).where(eq(articleTags.articleId, current.id));
  await db.delete(articles).where(eq(articles.id, current.id));
  return new NextResponse(null, { status: 204 });
}

