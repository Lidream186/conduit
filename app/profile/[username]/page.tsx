'use client';

import { useParams } from 'next/navigation';
import { ProfileView } from '@/components/ProfileView';
import { decodeRouteParam } from '@/lib/format';

export default function ProfilePage() {
  const params = useParams<{ username: string }>();
  return <ProfileView username={decodeRouteParam(String(params.username))} tab="articles" />;
}

