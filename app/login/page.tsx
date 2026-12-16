'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { ErrorList } from '@/components/ErrorList';
import { errorMessages } from '@/lib/client-api';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors([]);
    setBusy(true);
    try {
      await login(email.trim(), password);
      router.push('/');
    } catch (error) {
      setErrors(errorMessages(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <p className="eyebrow">Welcome back</p>
        <h1>Sign in</h1>
        <p className="form-intro">Pick up where you left off and keep the conversation going.</p>
        <ErrorList messages={errors} />
        <form onSubmit={handleSubmit} className="form-stack">
          <div className="field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              name="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              name="password"
              type="password"
              placeholder="Your password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="auth-switch">
          New to Conduit? <Link href="/register">Create an account</Link>
        </p>
        <div className="demo-hint">
          <span>Just exploring?</span>
          <code>demo@conduit.dev</code>
          <code>demo12345</code>
        </div>
      </div>
      <div className="auth-art" aria-hidden="true">
        <span className="auth-art-kicker">Notes from the workshop</span>
        <blockquote>“Write the post you wish you had found last week.”</blockquote>
        <span className="auth-art-rule" />
        <span className="auth-art-caption">Conduit — a RealWorld community</span>
      </div>
    </div>
  );
}

