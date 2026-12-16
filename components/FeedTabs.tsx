import Link from 'next/link';

export function FeedTabs({
  active,
  tag,
}: {
  active: 'global' | 'following' | 'tag';
  tag?: string;
}) {
  return (
    <div className="feed-toggle">
      <ul className="nav nav-pills">
        <li className="nav-item">
          <Link className={`nav-link ${active === 'global' ? 'active' : ''}`} href="/">
            Global Feed
          </Link>
        </li>
        <li className="nav-item">
          <Link
            className={`nav-link ${active === 'following' ? 'active' : ''}`}
            href="/?feed=following"
          >
            Your Feed
          </Link>
        </li>
        {tag ? (
          <li className="nav-item">
            <Link
              className={`nav-link ${active === 'tag' ? 'active' : ''}`}
              href={`/tag/${encodeURIComponent(tag)}`}
            >
              <span className="hash" aria-hidden="true">
                #
              </span>
              {tag}
            </Link>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

