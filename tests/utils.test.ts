import { describe, expect, it } from 'vitest';
import { ApiError, errorMessages } from '@/lib/client-api';
import { avatarSrc, decodeRouteParam, paragraphs } from '@/lib/format';
import { slugify } from '@/lib/slug';

describe('slugify', () => {
  it('creates readable kebab-case slugs', () => {
    expect(slugify('SQLite is probably enough')).toBe('sqlite-is-probably-enough');
    expect(slugify('  Hello,   World!  ')).toBe('hello-world');
  });

  it('keeps duplicate suffix generation possible for accented titles', () => {
    expect(slugify('Über den Wolken')).toBe('uber-den-wolken');
  });

  it('falls back for non-Latin titles', () => {
    expect(slugify('用 SQLite 写一个技术社区')).toBe('sqlite');
    expect(slugify('纯中文标题')).toBe('article');
  });
});

describe('content helpers', () => {
  it('splits article bodies into paragraphs without dropping content', () => {
    expect(paragraphs('one line\n\nsecond paragraph\n\n\nthird')).toEqual([
      'one line',
      'second paragraph',
      'third',
    ]);
  });

  it('always falls back to the local default avatar for unsafe URLs', () => {
    expect(avatarSrc(null)).toBe('/default-avatar.svg');
    expect(avatarSrc('javascript:alert(1)')).toBe('/default-avatar.svg');
    expect(avatarSrc('https://example.com/a.png')).toBe('https://example.com/a.png');
    expect(avatarSrc('/default-avatar.svg')).toBe('/default-avatar.svg');
  });

  it('decodes route params without throwing on malformed input', () => {
    expect(decodeRouteParam('hello%20world')).toBe('hello world');
    expect(decodeRouteParam('bad%')).toBe('bad%');
  });
});

describe('API error presentation', () => {
  it('turns RealWorld validation payloads into readable messages', () => {
    const messages = errorMessages(
      new ApiError(422, { title: ["can't be blank"], email: ['is invalid'] }),
    );
    expect(messages).toContain('Title: This field is required.');
    expect(messages).toContain('Please enter a valid value.');
  });

  it('uses a friendly login message for invalid credentials', () => {
    expect(errorMessages(new ApiError(401, { credentials: ['invalid'] }))).toEqual([
      'Invalid email or password.',
    ]);
  });
});

