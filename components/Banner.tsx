import { SearchForm } from '@/components/SearchForm';

export function Banner() {
  return (
    <div className="banner">
      <div className="container banner-inner">
        <p className="banner-eyebrow">A community for people who build</p>
        <h1 className="banner-title">Write what you learn.</h1>
        <p className="banner-copy">
          Read what matters, follow thoughtful authors, and publish the post you wish you had
          found last week.
        </p>
        <SearchForm />
      </div>
    </div>
  );
}

