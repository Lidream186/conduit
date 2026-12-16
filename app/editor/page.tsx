import type { Metadata } from 'next';
import { EditorScreen } from '@/components/EditorScreen';

export const metadata: Metadata = { title: 'Write a new article' };

export default function NewArticlePage() {
  return <EditorScreen />;
}

