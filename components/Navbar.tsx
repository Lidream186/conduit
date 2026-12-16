'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { Avatar } from '@/components/Avatar';

export function Navbar() {
  const { user, state } = useAuth();
  const pathname = usePathname();
  const homeActive = pathname === '/';

  return (
    <nav className="navbar">
      <div className="container navbar-inner">
        <Link href="/" className="navbar-brand" aria-label="Conduit home">
          <span className="brand-mark" aria-hidden="true">
            C
          </span>
          <span>Conduit</span>
        </Link>
        <div className="navbar-links">
          <Link className={`nav-link ${homeActive ? 'active' : ''}`} href="/">
            Home
          </Link>
          {state === 'loading' ? (
            <span className="nav-muted">Loading…</span>
          ) : state === 'unavailable' ? (
            <span className="nav-muted">Reconnecting…</span>
          ) : user ? (
            <>
              <Link className="nav-link" href="/editor">
                <span aria-hidden="true">✎</span> New post
              </Link>
              <Link className="nav-link" href="/settings">
                Settings
              </Link>
              <Link className="nav-profile" href={`/profile/${user.username}`}>
                <Avatar className="user-pic" src={user.image} alt={user.username} />
                <span>{user.username}</span>
              </Link>
            </>
          ) : (
            <>
              <Link className="nav-link" href="/login">
                Sign in
              </Link>
              <Link className="nav-link nav-signup" href="/register">
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

