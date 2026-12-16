'use client';

import { useParams } from 'next/navigation';
import { ArticleView } from '@/components/ArticleView';
import { decodeRouteParam } from '@/lib/format';

export default function ArticlePage() {
  const params = useParams<{ slug: string }>();
  return <ArticleView slug={decodeRouteParam(String(params.slug))} />;
}

