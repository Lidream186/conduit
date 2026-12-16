'use client';

import { useParams } from 'next/navigation';
import { EditorScreen } from '@/components/EditorScreen';
import { decodeRouteParam } from '@/lib/format';

export default function EditArticlePage() {
  const params = useParams<{ slug: string }>();
  return <EditorScreen slug={decodeRouteParam(String(params.slug))} />;
}

