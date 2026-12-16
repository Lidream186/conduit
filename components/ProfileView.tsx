'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { ArticlePreview } from '@/components/ArticlePreview';
import { Avatar } from '@/components/Avatar';
import { ErrorList } from '@/components/ErrorList';
import { Loading } from '@/components/Loading';
import { apiRequest, errorMessages } from '@/lib/client-api';
import type { Article, ArticleList, Profile } from '@/lib/types';

export function ProfileView({
  username,
  tab,
}: {
  username: string;
  tab: 'articles' | 'favorites';
}) {
  const { user, state } = useAuth();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [followBusy, setFollowBusy] = useState(false);

  useEffect(() => {
    if (state === 'loading') return;
    let cancelled = false;
    setLoading(true);
    setErrors([]);
    const query =
      tab === 'favorites'
        ? `favorited=${encodeURIComponent(username)}`
        : `author=${encodeURIComponent(username)}`;
    Promise.all([
      apiRequest<{ profile: Profile }>(`/api/profiles/${encodeURIComponent(username)}`),
      apiRequest<ArticleList>(`/api/articles?${query}&limit=10&offset=0`),
    ])
      .then(([profileData, articleData]) => {
        if (cancelled) return;
        setProfile(profileData.profile);
        setArticles(articleData.articles);
      })
      .catch((error) => {
        if (cancelled) return;
        setProfile(null);
        setArticles([]);
        setErrors(errorMessages(error));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [username, tab, state, user?.username]);

  async function toggleFollow() {
    if (!profile || followBusy) return;
    if (!user) {
      router.push('/login');
      return;
    }
    setFollowBusy(true);
    setErrors([]);
    try {
      const data = await apiRequest<{ profile: Profile }>(
        `/api/profiles/${encodeURIComponent(profile.username)}/follow`,
        { method: profile.following ? 'DELETE' : 'POST' },
      );
      setProfile(data.profile);
    } catch (error) {
      setErrors(errorMessages(error));
    } finally {
      setFollowBusy(false);
    }
  }

  const isOwn = user?.username === username;

  if (loading) {
    return (
      <div className="profile-page">
        <div className="profile-hero">
          <div className="container">
            <Loading label="Loading profile…" />
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="profile-page">
        <div className="container page narrow-page">
          <div className="panel">
            <h1>Profile not found</h1>
            <ErrorList messages={errors.length ? errors : ['This person is not on Conduit.']} />
            <Link href="/" className="btn btn-outline-secondary">
              Back to the Global Feed
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-page">
      <section className="profile-hero">
        <div className="container">
          <div className="user-info">
            <Avatar className="user-img" src={profile.image} alt={profile.username} />
            <div className="user-info-copy">
              <span className="eyebrow">Member of Conduit</span>
              <h4>{profile.username}</h4>
              <p className="profile-bio">{profile.bio ?? ''}</p>
              {isOwn ? (
                <Link href="/settings" className="btn btn-sm btn-outline-light">
                  Edit Profile Settings
                </Link>
              ) : (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-light"
                  onClick={toggleFollow}
                  disabled={followBusy}
                >
                  {profile.following ? 'Unfollow' : 'Follow'} {profile.username}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="container page profile-body">
        <ErrorList messages={errors} />
        <nav className="profile-tabs" aria-label="Profile articles">
          <Link
            href={`/profile/${encodeURIComponent(profile.username)}`}
            className={`profile-tab ${tab === 'articles' ? 'active' : ''}`}
          >
            My Articles
          </Link>
          <Link
            href={`/profile/${encodeURIComponent(profile.username)}/favorites`}
            className={`profile-tab ${tab === 'favorites' ? 'active' : ''}`}
          >
            Favorited
          </Link>
        </nav>

        {articles.length === 0 ? (
          <div className="empty-feed-message">
            {tab === 'favorites' ? (
              <>
                <strong>No favorites yet.</strong> Stories {profile.username} loves will show up
                here.
              </>
            ) : (
              <>
                <strong>Nothing published yet.</strong>{' '}
                {isOwn ? (
                  <Link href="/editor">Write your first story</Link>
                ) : (
                  `${profile.username} is still gathering their thoughts.`
                )}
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
      </div>
    </div>
  );
}
