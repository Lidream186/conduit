import { NextResponse, type NextRequest } from 'next/server';
import { clearSessionCookie } from '@/lib/auth';

export async function POST(_request: NextRequest) {
  const response = new NextResponse(null, { status: 204 });
  clearSessionCookie(response);
  return response;
}

