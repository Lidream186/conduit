'use client';

import { useParams } from 'next/navigation';
import { Suspense } from 'react';
import { HomeView } from '@/components/HomeView';
import { Loading } from '@/components/Loading';
import { decodeRouteParam } from '@/lib/format';

export default function TagPage() {
  const params = useParams<{ tag: string }>();
  const tag = decodeRouteParam(String(params.tag));
  return (
    <Suspense fallback={<Loading label="Loading tag…" />}>
      <HomeView tag={tag} />
    </Suspense>
  );
}

