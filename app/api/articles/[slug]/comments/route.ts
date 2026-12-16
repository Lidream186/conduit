import { eq } from 'drizzle-orm';
import { NextResponse, type NextRequest } from 'next/server';
import { findArticleId } from '@/lib/articles';
import { getCurrentUser } from '@/lib/auth';
import { commentWithAuthor, listComments } from '@/lib/comments';
import { db, ensureDatabase } from '@/lib/db';
import { comments } from '@/lib/db/schema';
import { errorResponse, isBlank, notFound, readJsonObject, unauthorized } from '@/lib/http';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  await ensureDatabase();
  const { slug } = await context.params;
  const articleId = await findArticleId(slug);
  if (!articleId) return notFound('article');
  const viewer = await getCurrentUser(request);
  const result = await listComments(articleId, viewer?.id ?? null);
  return NextResponse.json({ comments: result });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  await ensureDatabase();
  const viewer = await getCurrentUser(request);
  if (!viewer) return unauthorized();
  const { slug } = await context.params;
  const articleId = await findArticleId(slug);
  if (!articleId) return notFound('article');

  const body = await readJsonObject(request);
  const input = (body?.comment ?? {}) as Record<string, unknown>;
  if (isBlank(input.body)) return errorResponse(422, { body: ["can't be blank"] });

  const now = new Date();
  const [created] = await db
    .insert(comments)
    .values({
      body: String(input.body).trim(),
      articleId,
      authorId: viewer.id,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: comments.id });
  const comment = await commentWithAuthor(created.id, viewer.id);
  return NextResponse.json({ comment }, { status: 201 });
}

