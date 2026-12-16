import Link from 'next/link';

export function Pagination({
  page,
  limit,
  total,
  hrefFor,
}: {
  page: number;
  limit: number;
  total: number;
  hrefFor: (page: number) => string;
}) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);
  return (
    <nav className="pagination" aria-label="Pagination">
      {pages.map((item) => (
        <span key={item} className={`page-item ${item === page ? 'active' : ''}`}>
          <Link className="page-link" href={hrefFor(item)}>
            {item}
          </Link>
        </span>
      ))}
    </nav>
  );
}

