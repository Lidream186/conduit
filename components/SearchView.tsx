'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { ArticlePreview } from '@/components/ArticlePreview';
import { Loading } from '@/components/Loading';
import { Pagination } from '@/components/Pagination';
import { SearchForm } from '@/components/SearchForm';
import { apiRequest, errorMessages } from '@/lib/client-api';
import type { Article, ArticleList } from '@/lib/types';

const PAGE_SIZE = 10;

export function SearchView() {
  const searchParams = useSearchParams();
  const { state } = useAuth();
  const query = (searchParams.get('q') ?? '').trim();
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);
  const [articles, setArticles] = useState<Article[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (state === 'loading') return;
    if (!query) {
      setArticles([]);
      setCount(0);
      setErrors([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setErrors([]);
    const offset = (page - 1) * PAGE_SIZE;
    apiRequest<ArticleList>(
      `/api/articles?search=${encodeURIComponent(query)}&limit=${PAGE_SIZE}&offset=${offset}`,
    )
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
  }, [query, page, state]);

  return (
    <div className="container page search-page">
      <div className="search-head">
        <p className="eyebrow">Search the archive</p>
        <h1>{query ? `Results for “${query}”` : 'Find a story'}</h1>
        <SearchForm defaultValue={query} />
      </div>
      {errors.length > 0 ? (
        <div className="error-messages" role="alert">
          <p>{errors[0]}</p>
        </div>
      ) : null}
      {!query ? (
        <div className="empty-feed-message">
          Try a tag, a technology, or a phrase you remember from a story.
        </div>
      ) : loading ? (
        <Loading label="Searching stories…" />
      ) : articles.length === 0 ? (
        <div className="empty-feed-message">
          <strong>No matches.</strong> Try a shorter phrase or browse the{' '}
          <a href="/">Global Feed</a>.
        </div>
      ) : (
        <>
          <p className="search-count">
            {count} {count === 1 ? 'story' : 'stories'} found
          </p>
          <div className="article-list">
            {articles.map((article) => (
              <ArticlePreview key={article.slug} article={article} />
            ))}
          </div>
          <Pagination
            page={page}
            limit={PAGE_SIZE}
            total={count}
            hrefFor={(nextPage) =>
              nextPage === 1
                ? `/search?q=${encodeURIComponent(query)}`
                : `/search?q=${encodeURIComponent(query)}&page=${nextPage}`
            }
          />
        </>
      )}
    </div>
  );
}

