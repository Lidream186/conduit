'use client';

import { Suspense } from 'react';
import { Loading } from '@/components/Loading';
import { SearchView } from '@/components/SearchView';

export default function SearchPage() {
  return (
    <Suspense fallback={<Loading label="Preparing search…" />}>
      <SearchView />
    </Suspense>
  );
}

