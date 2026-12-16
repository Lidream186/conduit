'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Avatar } from '@/components/Avatar';
import { ErrorList } from '@/components/ErrorList';
import { Loading } from '@/components/Loading';
import { apiRequest, errorMessages } from '@/lib/client-api';
import { formatDate, paragraphs } from '@/lib/format';
import type { Article, Comment, Profile } from '@/lib/types';

export function ArticleView({ slug }: { slug: string }) {
  const { user, state } = useAuth();
  const router = useRouter();
  const [article, setArticle] = useState<Article | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [commentErrors, setCommentErrors] = useState<string[]>([]);
  const [commentBody, setCommentBody] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [commentBusy, setCommentBusy] = useState(false);

  useEffect(() => {
    if (state === 'loading') return;
    let cancelled = false;
    setLoading(true);
    setErrors([]);
    setCommentErrors([]);
    setArticle(null);
    setComments([]);
    Promise.all([
      apiRequest<{ article: Article }>(`/api/articles/${encodeURIComponent(slug)}`),
      apiRequest<{ comments: Comment[] }>(
        `/api/articles/${encodeURIComponent(slug)}/comments`,
      ),
    ])
      .then(([articleData, commentData]) => {
        if (cancelled) return;
        setArticle(articleData.article);
        setComments(commentData.comments);
      })
      .catch((error) => {
        if (!cancelled) setErrors(errorMessages(error));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, state, user?.username]);

  async function toggleFavorite() {
    if (!article || actionBusy) return;
    if (!user) {
      router.push('/login');
      return;
    }
    setActionBusy(true);
    setErrors([]);
    try {
      const data = await apiRequest<{ article: Article }>(
        `/api/articles/${encodeURIComponent(article.slug)}/favorite`,
        { method: article.favorited ? 'DELETE' : 'POST' },
      );
      setArticle(data.article);
    } catch (error) {
      setErrors(errorMessages(error));
    } finally {
      setActionBusy(false);
    }
  }

  async function toggleFollow() {
    if (!article || actionBusy) return;
    if (!user) {
      router.push('/login');
      return;
    }
    setActionBusy(true);
    setErrors([]);
    try {
      const data = await apiRequest<{ profile: Profile }>(
        `/api/profiles/${encodeURIComponent(article.author.username)}/follow`,
        { method: article.author.following ? 'DELETE' : 'POST' },
      );
      setArticle((current) =>
        current ? { ...current, author: { ...current.author, ...data.profile } } : current,
      );
    } catch (error) {
      setErrors(errorMessages(error));
    } finally {
      setActionBusy(false);
    }
  }

  async function deleteArticle() {
    if (!article || actionBusy) return;
    setActionBusy(true);
    setErrors([]);
    try {
      await apiRequest<void>(`/api/articles/${encodeURIComponent(article.slug)}`, {
        method: 'DELETE',
      });
      router.push('/');
    } catch (error) {
      setErrors(errorMessages(error));
      setActionBusy(false);
    }
  }

  async function postComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!article || !user || commentBusy) return;
    const body = commentBody.trim();
    if (!body) return;
    setCommentBusy(true);
    setCommentErrors([]);
    try {
      const data = await apiRequest<{ comment: Comment }>(
        `/api/articles/${encodeURIComponent(article.slug)}/comments`,
        { method: 'POST', body: JSON.stringify({ comment: { body } }) },
      );
      setComments((current) => [...current, data.comment]);
      setCommentBody('');
    } catch (error) {
      setCommentErrors(errorMessages(error));
    } finally {
      setCommentBusy(false);
    }
  }

  async function deleteComment(commentId: number) {
    if (!article) return;
    setCommentErrors([]);
    try {
      await apiRequest<void>(
        `/api/articles/${encodeURIComponent(article.slug)}/comments/${commentId}`,
        { method: 'DELETE' },
      );
      setComments((current) => current.filter((comment) => comment.id !== commentId));
    } catch (error) {
      setCommentErrors(errorMessages(error));
    }
  }

  if (loading || state === 'loading') {
    return (
      <div className="article-page">
        <div className="container page">
          <Loading label="Opening the story…" />
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="article-page">
        <div className="container page narrow-page">
          <div className="panel">
            <h1>Story not found</h1>
            <ErrorList messages={errors.length ? errors : ['This story may have been deleted.']} />
            <Link href="/" className="btn btn-outline-secondary">
              Back to the Global Feed
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isOwn = user?.username === article.author.username;
  const favoriteClass = article.favorited ? 'btn-primary' : 'btn-outline-primary';
  const favoriteLabel = article.favorited ? 'Unfavorite' : 'Favorite';

  return (
    <div className="article-page">
      <header className="article-hero">
        <div className="container article-hero-inner">
          <Link href="/" className="back-link">
            ← Back to the feed
          </Link>
          <h1>{article.title}</h1>
          <p className="article-lede">{article.description}</p>
          <div className="article-meta article-meta-hero">
            <Link className="author" href={`/profile/${article.author.username}`}>
              <Avatar
                className="article-author-img"
                src={article.author.image}
                alt={article.author.username}
              />
              <span>
                <strong>{article.author.username}</strong>
                <small>{formatDate(article.createdAt)}</small>
              </span>
            </Link>
            <div className="article-hero-actions">
              {!isOwn ? (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-light"
                  onClick={toggleFollow}
                  disabled={actionBusy}
                >
                  {article.author.following ? 'Unfollow' : 'Follow'} {article.author.username}
                </button>
              ) : null}
              <button
                type="button"
                className={`btn btn-sm ${favoriteClass} btn-hero-favorite`}
                onClick={toggleFavorite}
                disabled={actionBusy}
                aria-pressed={article.favorited}
              >
                <i className={`ion-heart ${article.favorited ? 'filled' : ''}`} aria-hidden="true">
                  ♥
                </i>
                {favoriteLabel} <span className="count">{article.favoritesCount}</span>
              </button>
              {isOwn ? (
                <>
                  <Link className="btn btn-sm btn-outline-light" href={`/editor/${encodeURIComponent(article.slug)}`}>
                    Edit Article
                  </Link>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-light"
                    onClick={deleteArticle}
                    disabled={actionBusy}
                  >
                    Delete Article
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <div className="container page article-layout">
        <div className="article-main">
          <ErrorList messages={errors} />
          <article className="article-body-card">
            <div className="article-content">
              {paragraphs(article.body ?? '').map((paragraph, index) => (
                <p key={`${article.slug}-${index}`}>{paragraph}</p>
              ))}
            </div>
            {article.tagList.length > 0 ? (
              <div className="tag-list article-tags">
                {article.tagList.map((tag) => (
                  <Link
                    key={tag}
                    href={`/tag/${encodeURIComponent(tag)}`}
                    className="tag-default tag-pill"
                  >
                    {tag}
                  </Link>
                ))}
              </div>
            ) : null}
            <div className="article-footer-actions">
              <Link className="author footer-author" href={`/profile/${article.author.username}`}>
                <Avatar
                  className="article-author-img"
                  src={article.author.image}
                  alt={article.author.username}
                />
                <span>Written by {article.author.username}</span>
              </Link>
              <span className="favorite-count">
                <i
                  className={`ion-heart ${article.favorited ? 'filled' : ''}`}
                  aria-hidden="true"
                >
                  ♥
                </i>
                Loved by {article.favoritesCount} {article.favoritesCount === 1 ? 'reader' : 'readers'}
              </span>
            </div>
          </article>
        </div>

        <aside className="article-aside">
          <div className="aside-author-card">
            <Avatar
              className="aside-author-img"
              src={article.author.image}
              alt={article.author.username}
            />
            <p className="eyebrow">About the author</p>
            <h2>{article.author.username}</h2>
            <p>{article.author.bio ?? 'Writing quietly about the craft of building software.'}</p>
            {!isOwn ? (
              <button
                type="button"
                className="btn btn-sm btn-outline-primary btn-block"
                onClick={toggleFollow}
                disabled={actionBusy}
              >
                {article.author.following ? 'Unfollow' : 'Follow'} {article.author.username}
              </button>
            ) : (
              <Link href="/settings" className="btn btn-sm btn-outline-secondary btn-block">
                Edit your profile
              </Link>
            )}
          </div>
          <div className="aside-stat">
            <span>Published</span>
            <strong>{formatDate(article.createdAt)}</strong>
            {article.updatedAt !== article.createdAt ? (
              <small>Updated {formatDate(article.updatedAt)}</small>
            ) : null}
            <span>Loved by</span>
            <strong>{article.favoritesCount} readers</strong>
          </div>
        </aside>
      </div>

      <section className="container article-comments" aria-label="Comments">
        <div className="comments-head">
          <p className="eyebrow">Join the conversation</p>
          <h2>
            Responses <span>{comments.length}</span>
          </h2>
        </div>

        {user ? (
          <form className="card comment-form" onSubmit={postComment}>
            <div className="card-block">
              <textarea
                name="comment"
                rows={3}
                placeholder="Write a comment..."
                value={commentBody}
                onChange={(event) => setCommentBody(event.target.value)}
                required
              />
            </div>
            <div className="card-footer">
              <Avatar
                className="comment-author-img"
                src={user.image}
                alt={user.username}
              />
              <span className="comment-as">Comment as {user.username}</span>
              <button type="submit" className="btn btn-sm btn-primary" disabled={commentBusy}>
                {commentBusy ? 'Posting…' : 'Post Comment'}
              </button>
            </div>
            {commentErrors.length > 0 ? (
              <div className="comment-error">
                <ErrorList messages={commentErrors} />
              </div>
            ) : null}
          </form>
        ) : (
          <div className="comment-signin">
            <button type="button" className="link-button" onClick={() => router.push('/login')}>
              Sign in
            </button>{' '}
            or{' '}
            <button type="button" className="link-button" onClick={() => router.push('/register')}>
              create an account
            </button>{' '}
            to join the conversation.
          </div>
        )}

        <div className="comment-list">
          {comments.length === 0 ? (
            <p className="no-comments">No responses yet. Start the conversation.</p>
          ) : (
            comments.map((comment) => (
              <div key={comment.id} className="card comment-card">
                <div className="card-block">
                  <p>{comment.body}</p>
                </div>
                <div className="card-footer comment-footer">
                  <Link
                    className="comment-author"
                    href={`/profile/${comment.author.username}`}
                  >
                    <Avatar
                      className="comment-author-img"
                      src={comment.author.image}
                      alt={comment.author.username}
                    />
                    <span>{comment.author.username}</span>
                  </Link>
                  <span className="date-posted">{formatDate(comment.createdAt)}</span>
                  {user?.username === comment.author.username ? (
                    <span className="mod-options">
                      <i
                        className="ion-trash-a"
                        role="button"
                        tabIndex={0}
                        aria-label="Delete comment"
                        onClick={() => deleteComment(comment.id)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            void deleteComment(comment.id);
                          }
                        }}
                      >
                        Delete
                      </i>
                    </span>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
