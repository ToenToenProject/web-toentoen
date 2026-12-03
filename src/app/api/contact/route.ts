import { NextRequest, NextResponse } from 'next/server';
import { getBackendBaseUrl, isStrictTlsRequired } from '@/config/apiConfig';

if (!isStrictTlsRequired() || process.env.ALLOW_INSECURE_DEV_TLS === 'true') {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
} else {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '1';
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Silently accept bot submissions caught by honeypot
    if (body?.website && String(body.website).trim() !== '') {
      return NextResponse.json({
        success: true,
        message: 'Pesan Anda telah diterima.',
      });
    }

    const baseUrl =
      process.env.NEXT_PUBLIC_OPS_API_URL?.trim().replace(/\/+$/, '') ||
      getBackendBaseUrl();

    const upstream = await fetch(`${baseUrl}/contact`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': req.headers.get('x-forwarded-for') || '',
      },
      body: JSON.stringify(body),
    });

    const json = await upstream.json().catch(() => ({
      success: false,
      message: 'Respons server tidak valid.',
    }));

    return NextResponse.json(json, { status: upstream.status });
  } catch {
    return NextResponse.json(
      { success: false, message: 'Gagal terhubung ke server. Silakan coba lagi.' },
      { status: 502 }
    );
  }
}
