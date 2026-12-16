import { NextRequest } from 'next/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { POST as register } from '@/app/api/users/route';
import { POST as login } from '@/app/api/users/login/route';
import { POST as createArticle, GET as listArticles } from '@/app/api/articles/route';
import { POST as favorite } from '@/app/api/articles/[slug]/favorite/route';
import { ensureDatabase } from '@/lib/db';

const suffix = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
const user = {
  username: `vitest_${suffix}`,
  email: `vitest_${suffix}@example.com`,
  password: 'password123',
};
let token = '';
let slug = '';

function jsonRequest(url: string, method: string, body: unknown, authToken?: string): NextRequest {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (authToken) headers.authorization = `Token ${authToken}`;
  return new NextRequest(url, { method, headers, body: JSON.stringify(body) });
}

beforeAll(async () => {
  await ensureDatabase();
});

describe('authentication API', () => {
  it('registers a user and returns the five RealWorld user fields', async () => {
    const response = await register(
      jsonRequest('http://localhost/api/users', 'POST', { user }),
    );
    expect(response.status).toBe(201);
    const data = await response.json();
    expect(Object.keys(data.user).sort()).toEqual(
      ['bio', 'email', 'image', 'token', 'username'].sort(),
    );
    expect(data.user.bio).toBeNull();
    expect(data.user.image).toBeNull();
    expect(data.user.token).toBeTruthy();
    token = data.user.token;
  });

  it('rejects blank registration fields with RealWorld validation messages', async () => {
    const response = await register(
      jsonRequest('http://localhost/api/users', 'POST', {
        user: { username: '', email: 'not-an-email', password: '' },
      }),
    );
    expect(response.status).toBe(422);
    const data = await response.json();
    expect(data.errors.username).toEqual(["can't be blank"]);
    expect(data.errors.email).toEqual(['is invalid']);
    expect(data.errors.password).toEqual(["can't be blank"]);
  });

  it('rejects duplicate usernames with 409', async () => {
    const response = await register(
      jsonRequest('http://localhost/api/users', 'POST', {
        user: { ...user, email: `other_${suffix}@example.com` },
      }),
    );
    expect(response.status).toBe(409);
    expect((await response.json()).errors.username).toEqual(['has already been taken']);
  });

  it('logs in with the correct password and rejects a wrong one', async () => {
    const success = await login(
      jsonRequest('http://localhost/api/users/login', 'POST', {
        user: { email: user.email, password: user.password },
      }),
    );
    expect(success.status).toBe(200);

    const failure = await login(
      jsonRequest('http://localhost/api/users/login', 'POST', {
        user: { email: user.email, password: 'wrong-password' },
      }),
    );
    expect(failure.status).toBe(401);
    expect((await failure.json()).errors.credentials).toEqual(['invalid']);
  });
});

describe('articles, filters and favorites API', () => {
  beforeAll(async () => {
    const response = await createArticle(
      jsonRequest(
        'http://localhost/api/articles',
        'POST',
        {
          article: {
            title: `Vitest article ${suffix}`,
            description: 'A test article',
            body: 'First paragraph.\n\nSecond paragraph.',
            tagList: [`vitest-${suffix}`],
          },
        },
        token,
      ),
    );
    expect(response.status).toBe(201);
    slug = (await response.json()).article.slug;
  });

  it('lists the created article without a body field', async () => {
    const listResponse = await listArticles(
      new NextRequest(`http://localhost/api/articles?author=${user.username}`),
    );
    const data = await listResponse.json();
    expect(data.articlesCount).toBe(1);
    expect(data.articles[0].slug).toBe(slug);
    expect(data.articles[0]).not.toHaveProperty('body');
    expect(data.articles[0].tagList).toEqual([`vitest-${suffix}`]);
    expect(Object.keys(data.articles[0]).sort()).toEqual(
      [
        'author',
        'createdAt',
        'description',
        'favorited',
        'favoritesCount',
        'slug',
        'tagList',
        'title',
        'updatedAt',
      ].sort(),
    );
  });

  it('filters articles by tag', async () => {
    const response = await listArticles(
      new NextRequest(`http://localhost/api/articles?tag=vitest-${suffix}`),
    );
    const data = await response.json();
    expect(data.articlesCount).toBe(1);
    expect(data.articles[0].slug).toBe(slug);
  });

  it('favorites an article and reports favorited=true for the viewer', async () => {
    const response = await favorite(
      jsonRequest(`http://localhost/api/articles/${slug}/favorite`, 'POST', {}, token),
      { params: Promise.resolve({ slug }) },
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.article.favorited).toBe(true);
    expect(data.article.favoritesCount).toBe(1);

    const filtered = await listArticles(
      new NextRequest(`http://localhost/api/articles?favorited=${user.username}`, {
        headers: { authorization: `Token ${token}` },
      }),
    );
    const filteredData = await filtered.json();
    expect(filteredData.articles.some((item: { slug: string }) => item.slug === slug)).toBe(true);
  });
});
