'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArticlePreview } from '@/components/ArticlePreview';
import { Banner } from '@/components/Banner';
import { FeedTabs } from '@/components/FeedTabs';
import { Loading } from '@/components/Loading';
import { Pagination } from '@/components/Pagination';
import { TagSidebar } from '@/components/TagSidebar';
import { useAuth } from '@/components/AuthProvider';
import { apiRequest, errorMessages } from '@/lib/client-api';
import type { Article, ArticleList } from '@/lib/types';

const PAGE_SIZE = 10;

export function HomeView({ tag }: { tag?: string }) {
  const searchParams = useSearchParams();
  const { state, user } = useAuth();
  const router = useRouter();
  const feedParam = searchParams.get('feed');
  const logicalFeed: 'global' | 'following' | 'tag' = tag
    ? 'tag'
    : feedParam === 'following'
      ? 'following'
      : 'global';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);

  const [articles, setArticles] = useState<Article[]>([]);
  const [count, setCount] = useState(0);
  const [popularTags, setPopularTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    apiRequest<{ tags: string[] }>('/api/tags')
      .then((data) => {
        if (!cancelled) setPopularTags(data.tags);
      })
      .catch(() => {
        if (!cancelled) setPopularTags([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (state === 'loading') return;
    if (logicalFeed === 'following' && !user) {
      router.replace('/login');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrors([]);
    const offset = (page - 1) * PAGE_SIZE;
    let path: string;
    if (logicalFeed === 'following') {
      path = `/api/articles/feed?limit=${PAGE_SIZE}&offset=${offset}`;
    } else {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
      if (tag) params.set('tag', tag);
      path = `/api/articles?${params.toString()}`;
    }
    apiRequest<ArticleList>(path)
      .then((data) => {
        if (cancelled) return;
        setArticles(data.articles);
        setCount(data.articlesCount);
      })
      .catch((error) => {
        if (cancelled) return;
        setArticles([]);
        setCount(0);
        setErrors(errorMessages(error));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [logicalFeed, page, tag, state, user, router]);

  function hrefForPage(nextPage: number): string {
    if (logicalFeed === 'tag' && tag) {
      return nextPage === 1
        ? `/tag/${encodeURIComponent(tag)}`
        : `/tag/${encodeURIComponent(tag)}?page=${nextPage}`;
    }
    if (logicalFeed === 'following') {
      return nextPage === 1 ? '/?feed=following' : `/?feed=following&page=${nextPage}`;
    }
    return nextPage === 1 ? '/' : `/?page=${nextPage}`;
  }

  const showBanner = logicalFeed === 'global';

  return (
    <>
      {showBanner ? <Banner /> : null}
      <div className="container page home-page">
        {tag ? (
          <div className="tag-page-head">
            <p className="eyebrow">Tagged stories</p>
            <h1>
              <span className="hash">#</span>
              {tag}
            </h1>
            <p>
              {count} {count === 1 ? 'story' : 'stories'} collected under this tag.
            </p>
          </div>
        ) : null}
        <div className="home-layout">
          <section className="feed-column" aria-label="Articles">
            <FeedTabs active={logicalFeed} tag={tag} />

            {errors.length > 0 ? (
              <div className="error-messages" role="alert">
                <p>{errors[0]}</p>
              </div>
            ) : null}

            {loading ? (
              <Loading label="Gathering stories…" />
            ) : articles.length === 0 ? (
              <div className="empty-feed-message">
                {logicalFeed === 'following' ? (
                  <>
                    <strong>Your feed is empty.</strong> Follow a few authors you enjoy, or
                    browse the <Link href="/">Global Feed</Link> to find your first ones.
                  </>
                ) : logicalFeed === 'tag' ? (
                  <>
                    <strong>Nothing here yet.</strong> Be the first to publish a story tagged
                    “{tag}”.
                  </>
                ) : (
                  <>
                    <strong>No stories yet.</strong> The first one is always the hardest —
                    <Link href="/editor"> write it here</Link>.
                  </>
                )}
              </div>
            ) : (
              <div className="article-list">
                {articles.map((article) => (
                  <ArticlePreview key={article.slug} article={article} />
                ))}
              </div>
            )}

            {!loading && articles.length > 0 ? (
              <Pagination page={page} limit={PAGE_SIZE} total={count} hrefFor={hrefForPage} />
            ) : null}
          </section>

          <div className="home-aside">
            <TagSidebar tags={popularTags} />
            <div className="aside-note">
              <span className="eyebrow">The Conduit promise</span>
              <p>
                No infinite scroll. No outrage engine. Ten stories at a time, written by
                people who actually build things.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

