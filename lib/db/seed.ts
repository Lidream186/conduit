import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import type { LibSQLDatabase } from 'drizzle-orm/libsql';
import * as schema from './schema';
import { articleTags, articles, comments, favorites, follows, tags, users } from './schema';

type Db = LibSQLDatabase<typeof schema>;

interface SeedUser {
  username: string;
  email: string;
  password: string;
  bio: string | null;
}

interface SeedArticle {
  author: string;
  slug: string;
  title: string;
  description: string;
  body: string;
  tags: string[];
  ageHours: number;
}

const SEED_USERS: SeedUser[] = [
  {
    username: 'demo',
    email: 'demo@conduit.dev',
    password: 'demo12345',
    bio: 'Curious builder. I write about shipping small, useful software.',
  },
  {
    username: 'maya',
    email: 'maya@conduit.dev',
    password: 'maya12345',
    bio: 'Product designer and notebook collector.',
  },
  {
    username: 'linus',
    email: 'linus@conduit.dev',
    password: 'linus12345',
    bio: 'Backend engineer. SQLite apologist.',
  },
  {
    username: 'grace',
    email: 'grace@conduit.dev',
    password: 'grace12345',
    bio: 'Indie hacker, occasional writer.',
  },
];

const SEED_ARTICLES: SeedArticle[] = [
  {
    author: 'linus',
    slug: 'sqlite-is-probably-enough',
    title: 'SQLite is probably enough',
    description:
      'Before you reach for a cluster, ask how much data one small file can actually hold.',
    body: `Most side projects do not need a distributed database. They need a place to put rows, a way to query them, and a backup that does not page someone at 3am.

SQLite gives you all three in a single file. It handles concurrent reads well, supports real transactions, and runs anywhere Node.js runs. For a publishing app with thousands of readers, it is not a toy.

The real rule is simpler than a technology decision tree: choose the least complicated tool that survives your next twelve months. You can always migrate when the numbers tell you to.`,
    tags: ['sqlite', 'architecture', 'backend'],
    ageHours: 50,
  },
  {
    author: 'maya',
    slug: 'designing-a-calm-writing-ritual',
    title: 'Designing a calm writing ritual',
    description: 'The best writing interface is the one that gets out of your way.',
    body: `I used to think a writing tool needed more features. More templates, more panels, more clever AI helpers. What I actually needed was less.

The interface I keep coming back to has three things: a title, a blank page, and a publish button. Everything else waits until I have something worth reading.

A calm writing ritual starts before the software. Close the extra tabs, set a timer for twenty-five minutes, and give yourself permission to write a bad first draft.`,
    tags: ['writing', 'design', 'habits'],
    ageHours: 30,
  },
  {
    author: 'grace',
    slug: 'what-shipping-a-tiny-product-taught-me',
    title: 'What shipping a tiny product taught me',
    description: 'Small launches are rehearsals for the bigger decisions.',
    body: `I shipped a two-page tool last month. It took a weekend to build and a full week to tell people about it.

The surprising part was not the code. It was how many assumptions disappeared the moment a stranger tried to use it. A label I thought was obvious confused half the testers. A feature I was proud of went untouched.

Shipping tiny things continuously is how you build judgment. You learn to finish, to listen, and to throw away the feature nobody asked for.`,
    tags: ['product', 'engineering', 'shipping'],
    ageHours: 20,
  },
  {
    author: 'demo',
    slug: 'welcome-to-conduit',
    title: 'Welcome to Conduit',
    description: 'A small, opinionated place for engineers to write down what they learn.',
    body: `Conduit is a publishing community for people who build things. No follower counts shouting at you, no algorithmic feed deciding what you should think about. Read your feed, follow the authors you like, and write the post you wish you had found last week.

This demo instance ships with a few seeded authors and articles so you can try the product immediately. Sign in with the demo account, publish a post, leave a comment, or explore by tag.`,
    tags: ['conduit', 'welcome', 'community'],
    ageHours: 4,
  },
];

/**
 * Seeds demo authors, posts, comments and a couple of favorites so that a
 * fresh instance looks like a living community and the E2E suite has content
 * from more than one author to discover.
 */
export async function seedDemoContent(db: Db): Promise<void> {
  const now = Date.now();
  const userIds = new Map<string, number>();
  for (const seed of SEED_USERS) {
    const inserted = await db
      .insert(users)
      .values({
        username: seed.username,
        email: seed.email,
        passwordHash: bcrypt.hashSync(seed.password, 10),
        bio: seed.bio,
        image: null,
        createdAt: new Date(now - 1000 * 60 * 60 * 24 * 30),
      })
      .returning({ id: users.id });
    userIds.set(seed.username, inserted[0].id);
  }

  const articleIds = new Map<string, number>();
  for (const seed of SEED_ARTICLES) {
    const authorId = userIds.get(seed.author);
    if (!authorId) continue;
    const created = new Date(now - seed.ageHours * 60 * 60 * 1000);
    const inserted = await db
      .insert(articles)
      .values({
        slug: seed.slug,
        title: seed.title,
        description: seed.description,
        body: seed.body,
        authorId,
        createdAt: created,
        updatedAt: created,
      })
      .returning({ id: articles.id });
    const articleId = inserted[0].id;
    articleIds.set(seed.slug, articleId);

    for (const name of seed.tags) {
      await db.insert(tags).values({ name }).onConflictDoNothing();
      const [tag] = await db.select({ id: tags.id }).from(tags).where(eq(tags.name, name)).limit(1);
      if (tag) {
        await db
          .insert(articleTags)
          .values({ articleId, tagId: tag.id })
          .onConflictDoNothing();
      }
    }
  }

  const mayaId = userIds.get('maya');
  const linusId = userIds.get('linus');
  const demoId = userIds.get('demo');
  const graceId = userIds.get('grace');

  if (mayaId && linusId && demoId) {
    await db.insert(follows).values([
      { followerId: demoId, followingId: linusId },
      { followerId: demoId, followingId: mayaId },
    ]);
  }
  if (graceId && mayaId) {
    await db.insert(follows).values([{ followerId: graceId, followingId: mayaId }]);
  }
  if (demoId) {
    await db.insert(favorites).values([
      { userId: demoId, articleId: articleIds.get('sqlite-is-probably-enough')! },
      { userId: demoId, articleId: articleIds.get('designing-a-calm-writing-ritual')! },
    ]);
  }
  if (mayaId) {
    await db.insert(favorites).values([
      { userId: mayaId, articleId: articleIds.get('sqlite-is-probably-enough')! },
    ]);
  }

  const sqliteArticleId = articleIds.get('sqlite-is-probably-enough');
  if (sqliteArticleId && mayaId && demoId) {
    await db.insert(comments).values([
      {
        articleId: sqliteArticleId,
        authorId: mayaId,
        body: 'The "least complicated tool that survives your next twelve months" line is going on my wall.',
        createdAt: new Date(now - 1000 * 60 * 60 * 10),
        updatedAt: new Date(now - 1000 * 60 * 60 * 10),
      },
      {
        articleId: sqliteArticleId,
        authorId: demoId,
        body: 'Backups are the part people forget. A single file is easy to back up — and easy to lose.',
        createdAt: new Date(now - 1000 * 60 * 60 * 6),
        updatedAt: new Date(now - 1000 * 60 * 60 * 6),
      },
    ]);
  }
}
