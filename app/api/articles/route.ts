import { NextResponse, type NextRequest } from 'next/server';
import { findArticleBySlug, listArticles, replaceArticleTags } from '@/lib/articles';
import { getCurrentUser } from '@/lib/auth';
import { db, ensureDatabase } from '@/lib/db';
import { articles } from '@/lib/db/schema';
import { errorResponse, isBlank, parsePositiveInt, readJsonObject, unauthorized } from '@/lib/http';
import { createUniqueSlug } from '@/lib/slug';

export async function GET(request: NextRequest) {
  await ensureDatabase();
  const viewer = await getCurrentUser(request);
  const params = request.nextUrl.searchParams;

  const result = await listArticles({
    viewerId: viewer?.id ?? null,
    tag: params.get('tag')?.trim() || null,
    author: params.get('author')?.trim() || null,
    favorited: params.get('favorited')?.trim() || null,
    search: params.get('search')?.trim() || null,
    limit: parsePositiveInt(params.get('limit'), 20, 1, 100),
    offset: parsePositiveInt(params.get('offset'), 0),
  });
  return NextResponse.json(result);
}

export async function POST(request: NextRequest) {
  await ensureDatabase();
  const viewer = await getCurrentUser(request);
  if (!viewer) return unauthorized();

  const body = await readJsonObject(request);
  const input = (body?.article ?? {}) as Record<string, unknown>;
  const errors: Record<string, string[]> = {};
  if (isBlank(input.title)) errors.title = ["can't be blank"];
  if (isBlank(input.description)) errors.description = ["can't be blank"];
  if (isBlank(input.body)) errors.body = ["can't be blank"];
  if (input.tagList !== undefined && !Array.isArray(input.tagList)) {
    errors.tagList = ['is invalid'];
  }
  if (Object.keys(errors).length > 0) return errorResponse(422, errors);

  const title = String(input.title).trim();
  const description = String(input.description).trim();
  const articleBody = String(input.body).trim();
  const tagList = Array.isArray(input.tagList)
    ? input.tagList.filter((tag): tag is string => typeof tag === 'string')
    : [];
  const now = new Date();
  const slug = await createUniqueSlug(title);

  const [created] = await db
    .insert(articles)
    .values({
      slug,
      title,
      description,
      body: articleBody,
      authorId: viewer.id,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: articles.id });
  await replaceArticleTags(created.id, tagList);
  const article = await findArticleBySlug(slug, viewer.id);
  return NextResponse.json({ article }, { status: 201 });
}

