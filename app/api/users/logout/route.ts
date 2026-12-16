import { NextResponse, type NextRequest } from 'next/server';
import { clearSessionCookie } from '@/lib/auth';

export async function POST(request: NextRequest) {
  const response = new NextResponse(null, { status: 204 });
  clearSessionCookie(response, request);
  return response;
}
