'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Avatar } from '@/components/Avatar';
import { apiRequest } from '@/lib/client-api';
import { formatDate } from '@/lib/format';
import type { Article } from '@/lib/types';

export function ArticlePreview({ article: initial }: { article: Article }) {
  const [article, setArticle] = useState(initial);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setArticle(initial);
  }, [initial]);

  async function toggleFavorite() {
    if (busy) return;
    setBusy(true);
    try {
      const data = await apiRequest<{ article: Article }>(
        `/api/articles/${encodeURIComponent(article.slug)}/favorite`,
        // keepalive lets the request finish if a reader navigates immediately
        { method: article.favorited ? 'DELETE' : 'POST', keepalive: true },
      );
      setArticle((current) => ({
        ...current,
        favorited: data.article.favorited,
        favoritesCount: data.article.favoritesCount,
      }));
    } catch {
      // The next navigation or refresh reconciles state; keep the card usable.
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="article-preview">
      <div className="article-preview-top">
        <div className="article-meta">
          <Link className="author" href={`/profile/${article.author.username}`}>
            <Avatar
              className="article-author-img"
              src={article.author.image}
              alt={article.author.username}
            />
            <span className="author-name">{article.author.username}</span>
          </Link>
          <span className="date">{formatDate(article.createdAt)}</span>
        </div>
        <button
          type="button"
          className={`btn btn-sm btn-favorite ${
            article.favorited ? 'btn-primary' : 'btn-outline-primary'
          }`}
          onClick={toggleFavorite}
          disabled={busy}
          aria-pressed={article.favorited}
        >
          <i className={`ion-heart ${article.favorited ? 'filled' : ''}`} aria-hidden="true">
            ♥
          </i>
          {article.favorited ? 'Unfavorite' : 'Favorite'}
          <span className="count">{article.favoritesCount}</span>
        </button>
      </div>

      <Link className="preview-link" href={`/article/${encodeURIComponent(article.slug)}`}>
        <h1>{article.title}</h1>
        <p>{article.description}</p>
        <span className="read-more">Read the story →</span>
      </Link>

      {article.tagList.length > 0 ? (
        <ul className="tag-list">
          {article.tagList.map((tag) => (
            <li key={tag}>
              <Link className="tag-default tag-pill" href={`/tag/${encodeURIComponent(tag)}`}>
                {tag}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
