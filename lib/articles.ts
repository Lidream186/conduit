import { and, asc, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { db } from '@/lib/db';
import { articleTags, articles, tags, users } from '@/lib/db/schema';
import type { Article, ArticleList, Profile } from '@/lib/types';

export interface ListParams {
  viewerId: number | null;
  tag?: string | null;
  author?: string | null;
  favorited?: string | null;
  search?: string | null;
  limit?: number;
  offset?: number;
  feed?: boolean;
}

const articleColumns = {
  id: articles.id,
  slug: articles.slug,
  title: articles.title,
  description: articles.description,
  createdAt: articles.createdAt,
  updatedAt: articles.updatedAt,
  authorId: users.id,
  authorUsername: users.username,
  authorBio: users.bio,
  authorImage: users.image,
  favoritesCount: sql<number>`(select count(*) from favorites where favorites.article_id = ${articles.id})`,
};

function followingExpression(viewerId: number | null): SQL<number> {
  if (viewerId === null) return sql<number>`0`;
  return sql<number>`exists (select 1 from follows where follows.follower_id = ${viewerId} and follows.following_id = ${articles.authorId})`;
}

function favoritedExpression(viewerId: number | null): SQL<number> {
  if (viewerId === null) return sql<number>`0`;
  return sql<number>`exists (select 1 from favorites where favorites.article_id = ${articles.id} and favorites.user_id = ${viewerId})`;
}

function buildConditions(params: ListParams): SQL[] {
  const conditions: SQL[] = [];
  if (params.tag) {
    conditions.push(
      sql`exists (select 1 from article_tags where article_tags.article_id = ${articles.id} and article_tags.tag_id in (select id from tags where name = ${params.tag}))`,
    );
  }
  if (params.author) {
    conditions.push(eq(users.username, params.author));
  }
  if (params.favorited) {
    conditions.push(
      sql`exists (select 1 from favorites where favorites.article_id = ${articles.id} and favorites.user_id in (select id from users where username = ${params.favorited}))`,
    );
  }
  if (params.search && params.search.trim()) {
    const needle = params.search.trim().toLowerCase();
    conditions.push(
      sql`(instr(lower(${articles.title}), ${needle}) > 0 or instr(lower(${articles.description}), ${needle}) > 0 or instr(lower(${articles.body}), ${needle}) > 0)`,
    );
  }
  if (params.feed) {
    if (params.viewerId === null) {
      conditions.push(sql`1 = 0`);
    } else {
      conditions.push(
        sql`exists (select 1 from follows where follows.follower_id = ${params.viewerId} and follows.following_id = ${articles.authorId})`,
      );
    }
  }
  return conditions;
}

async function tagsForArticles(ids: number[]): Promise<Map<number, string[]>> {
  const map = new Map<number, string[]>();
  if (ids.length === 0) return map;
  const rows = await db
    .select({ articleId: articleTags.articleId, name: tags.name })
    .from(articleTags)
    .innerJoin(tags, eq(articleTags.tagId, tags.id))
    .where(inArray(articleTags.articleId, ids))
    .orderBy(asc(articleTags.id));
  for (const row of rows) {
    const list = map.get(row.articleId) ?? [];
    list.push(row.name);
    map.set(row.articleId, list);
  }
  return map;
}

function toProfile(row: {
  authorUsername: string;
  authorBio: string | null;
  authorImage: string | null;
  following: number;
}): Profile {
  return {
    username: row.authorUsername,
    bio: row.authorBio ?? null,
    image: row.authorImage ?? null,
    following: Boolean(row.following),
  };
}

export async function listArticles(params: ListParams): Promise<ArticleList> {
  const limit = params.limit ?? 20;
  const offset = params.offset ?? 0;
  const conditions = buildConditions(params);
  const where = conditions.length ? and(...conditions) : undefined;

  const rows = await db
    .select({
      ...articleColumns,
      following: followingExpression(params.viewerId),
      favorited: favoritedExpression(params.viewerId),
    })
    .from(articles)
    .innerJoin(users, eq(articles.authorId, users.id))
    .where(where)
    .orderBy(desc(articles.createdAt), desc(articles.id))
    .limit(limit)
    .offset(offset);

  const [countRow] = await db
    .select({ value: sql<number>`count(*)` })
    .from(articles)
    .innerJoin(users, eq(articles.authorId, users.id))
    .where(where);

  const tagMap = await tagsForArticles(rows.map((row) => row.id));
  const result: Article[] = rows.map((row) => ({
    slug: row.slug,
    title: row.title,
    description: row.description,
    tagList: tagMap.get(row.id) ?? [],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    favorited: Boolean(row.favorited),
    favoritesCount: Number(row.favoritesCount),
    author: toProfile(row),
  }));

  return { articles: result, articlesCount: Number(countRow?.value ?? 0) };
}

export async function findArticleBySlug(
  slug: string,
  viewerId: number | null,
): Promise<Article | null> {
  const [row] = await db
    .select({
      ...articleColumns,
      body: articles.body,
      following: followingExpression(viewerId),
      favorited: favoritedExpression(viewerId),
    })
    .from(articles)
    .innerJoin(users, eq(articles.authorId, users.id))
    .where(eq(articles.slug, slug))
    .limit(1);
  if (!row) return null;
  const tagMap = await tagsForArticles([row.id]);
  return {
    slug: row.slug,
    title: row.title,
    description: row.description,
    body: row.body,
    tagList: tagMap.get(row.id) ?? [],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    favorited: Boolean(row.favorited),
    favoritesCount: Number(row.favoritesCount),
    author: toProfile(row),
  };
}

export async function findArticleId(slug: string): Promise<number | null> {
  const [row] = await db
    .select({ id: articles.id })
    .from(articles)
    .where(eq(articles.slug, slug))
    .limit(1);
  return row?.id ?? null;
}

export async function articleAuthorId(slug: string): Promise<number | null> {
  const [row] = await db
    .select({ authorId: articles.authorId })
    .from(articles)
    .where(eq(articles.slug, slug))
    .limit(1);
  return row?.authorId ?? null;
}

export async function replaceArticleTags(articleId: number, rawTagList: string[]): Promise<void> {
  await db.delete(articleTags).where(eq(articleTags.articleId, articleId));
  const seen = new Set<string>();
  for (const raw of rawTagList) {
    const name = raw.trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    await db.insert(tags).values({ name }).onConflictDoNothing();
    const [tag] = await db.select({ id: tags.id }).from(tags).where(eq(tags.name, name)).limit(1);
    if (!tag) continue;
    await db
      .insert(articleTags)
      .values({ articleId, tagId: tag.id })
      .onConflictDoNothing();
  }
}
