import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container page narrow-page">
      <div className="panel">
        <p className="eyebrow">404</p>
        <h1>This page took a different turn.</h1>
        <p className="form-intro">The story you were looking for could not be found.</p>
        <Link href="/" className="btn btn-primary">
          Back to the Global Feed
        </Link>
      </div>
    </div>
  );
}

