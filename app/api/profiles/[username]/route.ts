import { NextResponse, type NextRequest } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ensureDatabase } from '@/lib/db';
import { notFound } from '@/lib/http';
import { findProfile } from '@/lib/profiles';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ username: string }> },
) {
  await ensureDatabase();
  const { username } = await context.params;
  const viewer = await getCurrentUser(request);
  const found = await findProfile(username, viewer?.id ?? null);
  if (!found) return notFound('profile');
  return NextResponse.json({ profile: found.profile });
}

