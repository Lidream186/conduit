import { createClient, type Client } from '@libsql/client';
import { count } from 'drizzle-orm';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import * as schema from './schema';
import { users } from './schema';
import { seedDemoContent } from './seed';

const databaseUrl =
  process.env.DATABASE_URL ?? process.env.TURSO_DATABASE_URL ?? 'file:./data/conduit.db';

// A local SQLite file must have its parent directory before libSQL can open it.
if (databaseUrl.startsWith('file:')) {
  const filePath = databaseUrl.slice('file:'.length);
  mkdirSync(dirname(resolve(filePath)), { recursive: true });
}

export const sqlite: Client = createClient({
  url: databaseUrl,
  authToken: process.env.DATABASE_AUTH_TOKEN ?? process.env.TURSO_AUTH_TOKEN,
});

export const db: LibSQLDatabase<typeof schema> = drizzle(sqlite, { schema });

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    bio TEXT,
    image TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  )`,
  `CREATE TABLE IF NOT EXISTS follows (
    follower_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    following_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS follows_pair_idx ON follows (follower_id, following_id)`,
  `CREATE INDEX IF NOT EXISTS follows_following_idx ON follows (following_id)`,
  `CREATE TABLE IF NOT EXISTS articles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    body TEXT NOT NULL,
    author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  )`,
  `CREATE INDEX IF NOT EXISTS articles_author_idx ON articles (author_id)`,
  `CREATE INDEX IF NOT EXISTS articles_created_idx ON articles (created_at)`,
  `CREATE TABLE IF NOT EXISTS tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  )`,
  `CREATE TABLE IF NOT EXISTS article_tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS article_tags_pair_idx ON article_tags (article_id, tag_id)`,
  `CREATE INDEX IF NOT EXISTS article_tags_tag_idx ON article_tags (tag_id)`,
  `CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    body TEXT NOT NULL,
    article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
    author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  )`,
  `CREATE INDEX IF NOT EXISTS comments_article_idx ON comments (article_id)`,
  `CREATE TABLE IF NOT EXISTS favorites (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS favorites_pair_idx ON favorites (user_id, article_id)`,
  `CREATE INDEX IF NOT EXISTS favorites_article_idx ON favorites (article_id)`,
];

let bootPromise: Promise<void> | null = null;

/**
 * Creates the schema on a fresh database (local file or hosted Turso) and
 * seeds the demo community once. Safe to call from every route handler.
 */
export function ensureDatabase(): Promise<void> {
  if (!bootPromise) {
    bootPromise = boot().catch((error) => {
      bootPromise = null;
      throw error;
    });
  }
  return bootPromise;
}

async function boot(): Promise<void> {
  for (const statement of SCHEMA_STATEMENTS) {
    await sqlite.execute(statement);
  }
  const [row] = await db.select({ value: count() }).from(users);
  if (!row || Number(row.value) === 0) {
    await seedDemoContent(db);
  }
}
