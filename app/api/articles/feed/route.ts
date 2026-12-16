import { NextResponse, type NextRequest } from 'next/server';
import { listArticles } from '@/lib/articles';
import { getCurrentUser } from '@/lib/auth';
import { ensureDatabase } from '@/lib/db';
import { parsePositiveInt, unauthorized } from '@/lib/http';

export async function GET(request: NextRequest) {
  await ensureDatabase();
  const viewer = await getCurrentUser(request);
  if (!viewer) return unauthorized();
  const params = request.nextUrl.searchParams;
  const result = await listArticles({
    viewerId: viewer.id,
    feed: true,
    limit: parsePositiveInt(params.get('limit'), 20, 1, 100),
    offset: parsePositiveInt(params.get('offset'), 0),
  });
  return NextResponse.json(result);
}

