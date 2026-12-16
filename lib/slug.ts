import { and, eq, ne } from 'drizzle-orm';
import { db } from '@/lib/db';
import { articles } from '@/lib/db/schema';

export function slugify(value: string): string {
  const base = value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return base || 'article';
}

async function slugExists(slug: string, excludeId?: number): Promise<boolean> {
  const condition =
    excludeId === undefined
      ? eq(articles.slug, slug)
      : and(eq(articles.slug, slug), ne(articles.id, excludeId));
  const [row] = await db.select({ id: articles.id }).from(articles).where(condition).limit(1);
  return Boolean(row);
}

/**
 * Builds a readable, unique slug. Duplicate titles get -2, -3, ... suffixes
 * and non-Latin titles fall back to an "article" base.
 */
export async function createUniqueSlug(title: string, excludeId?: number): Promise<string> {
  const base = slugify(title);
  if (!(await slugExists(base, excludeId))) return base;
  for (let suffix = 2; suffix < 1000; suffix += 1) {
    const candidate = `${base}-${suffix}`;
    if (!(await slugExists(candidate, excludeId))) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

