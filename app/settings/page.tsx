'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { ErrorList } from '@/components/ErrorList';
import { Loading } from '@/components/Loading';
import { apiRequest, errorMessages } from '@/lib/client-api';
import type { User } from '@/lib/types';

export default function SettingsPage() {
  const { user, state, updateUser, logout } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [image, setImage] = useState('');
  const [bio, setBio] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!user) return;
    setUsername(user.username);
    setEmail(user.email);
    setImage(user.image ?? '');
    setBio(user.bio ?? '');
  }, [user]);

  useEffect(() => {
    if (state === 'unauthenticated' && !loggingOut) router.replace('/login');
  }, [state, router, loggingOut]);

  if (state === 'loading') return <Loading label="Loading your settings…" />;
  if (state === 'unavailable') {
    return (
      <div className="container page narrow-page">
        <div className="panel">
          <h1>Settings</h1>
          <p className="form-intro">We could not reach the server. Please refresh in a moment.</p>
        </div>
      </div>
    );
  }
  if (!user) return <Loading label="Redirecting to sign in…" />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors([]);
    setNotice('');
    setBusy(true);
    try {
      const payload: Record<string, string> = {
        username: username.trim(),
        email: email.trim(),
        bio,
        image,
      };
      if (password) payload.password = password;
      const data = await apiRequest<{ user: User }>('/api/user', {
        method: 'PUT',
        body: JSON.stringify({ user: payload }),
      });
      updateUser(data.user);
      setPassword('');
      router.push(`/profile/${data.user.username}`);
    } catch (error) {
      setErrors(errorMessages(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    setBusy(true);
    try {
      await logout();
      router.push('/');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container page narrow-page">
      <div className="page-heading">
        <p className="eyebrow">Your account</p>
        <h1>Settings</h1>
        <p className="form-intro">Update how you appear to readers across Conduit.</p>
      </div>
      <div className="panel settings-panel">
        <ErrorList messages={errors} />
        {notice ? <p className="form-notice">{notice}</p> : null}
        <form onSubmit={handleSubmit} className="form-stack">
          <div className="field">
            <label htmlFor="settings-image">Profile image URL</label>
            <input
              id="settings-image"
              name="image"
              type="text"
              placeholder="https://…"
              value={image}
              onChange={(event) => setImage(event.target.value)}
            />
            <span className="field-hint">Leave empty to use the default avatar.</span>
          </div>
          <div className="field">
            <label htmlFor="settings-username">Username</label>
            <input
              id="settings-username"
              name="username"
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="settings-bio">Short bio</label>
            <textarea
              id="settings-bio"
              name="bio"
              rows={4}
              placeholder="What do you write about?"
              value={bio}
              onChange={(event) => setBio(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="settings-email">Email</label>
            <input
              id="settings-email"
              name="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="settings-password">New password</label>
            <input
              id="settings-password"
              name="password"
              type="password"
              placeholder="Leave blank to keep your current password"
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Saving…' : 'Update Settings'}
            </button>
            <button
              type="button"
              className="btn btn-outline-danger"
              onClick={handleLogout}
              disabled={busy}
            >
              Or click here to logout
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
