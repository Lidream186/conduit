import { asc, desc, eq, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db, ensureDatabase } from '@/lib/db';
import { articleTags, tags } from '@/lib/db/schema';

export async function GET() {
  await ensureDatabase();
  const rows = await db
    .select({ name: tags.name, uses: sql<number>`count(*)` })
    .from(tags)
    .innerJoin(articleTags, eq(articleTags.tagId, tags.id))
    .groupBy(tags.id, tags.name)
    .orderBy(desc(sql`count(*)`), asc(tags.name));
  return NextResponse.json({ tags: rows.map((row) => row.name) });
}

