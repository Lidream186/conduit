import Link from 'next/link';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div>
          <span className="footer-brand">Conduit</span>
          <span className="footer-note">
            A quiet place for builders to write down what they learn.
          </span>
        </div>
        <div className="footer-links">
          <Link href="/">Home</Link>
          <a href="https://github.com/realworld-apps/realworld" target="_blank" rel="noreferrer">
            RealWorld spec
          </a>
        </div>
      </div>
    </footer>
  );
}
