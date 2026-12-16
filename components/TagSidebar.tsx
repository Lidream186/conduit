import Link from 'next/link';

export function TagSidebar({ tags }: { tags: string[] }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-heading">
        <span className="eyebrow">Explore</span>
        <h3>Popular tags</h3>
      </div>
      <div className="tag-list">
        {tags.length === 0 ? (
          <p className="sidebar-empty">Tags will appear as people publish.</p>
        ) : (
          tags.map((tag) => (
            <Link
              key={tag}
              href={`/tag/${encodeURIComponent(tag)}`}
              className="tag-pill tag-default"
            >
              {tag}
            </Link>
          ))
        )}
      </div>
      <div className="sidebar-tip">
        <span className="tip-mark" aria-hidden="true">
          ✳
        </span>
        <p>
          <strong>Tip:</strong> press <kbd>#</kbd> in your editor to organise a post with tags.
        </p>
      </div>
    </aside>
  );
}

