import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');
  const expected = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || 'pulse-verify-2026';

  if (mode === 'subscribe' && token === expected) {
    return new NextResponse(challenge, { status: 200 });
  }
  return new NextResponse('Forbidden', { status: 403 });
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const secret = process.env.WHATSAPP_APP_SECRET || '';

  if (secret) {
    const sig = req.headers.get('x-hub-signature-256') || '';
    const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
    }
  }

  const payload = JSON.parse(rawBody || '{}');
  const entries = payload?.entry || [];
  const supabaseAdmin = getSupabaseAdmin();

  for (const entry of entries) {
    for (const change of entry?.changes || []) {
      for (const msg of change?.value?.messages || []) {
        const text = String(msg.text?.body || '').trim().toUpperCase();
        const from = String(msg.from || '').trim();
        if (supabaseAdmin && from && ['STOP', 'UNSUBSCRIBE'].includes(text)) {
          await supabaseAdmin
            .from('contacts')
            .update({ opt_in: false })
            .or(`phone.eq.${from},phone.eq.+${from}`);
        }
      }
    }
  }

  return NextResponse.json({ received: true });
}
