export function SearchForm({
  defaultValue = '',
  compact = false,
}: {
  defaultValue?: string;
  compact?: boolean;
}) {
  return (
    <form className={compact ? 'search-form compact' : 'search-form'} action="/search" method="get">
      <label className="sr-only" htmlFor={compact ? 'search-compact' : 'search-main'}>
        Search articles
      </label>
      <input
        id={compact ? 'search-compact' : 'search-main'}
        type="search"
        name="q"
        placeholder="Search titles, topics, ideas…"
        defaultValue={defaultValue}
        autoComplete="off"
      />
      <button type="submit" className="btn btn-search">
        Search
      </button>
    </form>
  );
}

