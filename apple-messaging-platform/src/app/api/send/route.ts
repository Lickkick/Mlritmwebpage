import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { checkRateLimit } from '@/lib/rateLimit';

const processedKeys = new Set<string>();

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rate = checkRateLimit(`send:${ip}`, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded. Try again in a minute.' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  if (!body || !body.campaignName || !Array.isArray(body.recipients) || body.recipients.length === 0) {
    return NextResponse.json({ error: 'Campaign name and at least one recipient are required.' }, { status: 400 });
  }

  if (body.idempotencyKey && processedKeys.has(body.idempotencyKey)) {
    return NextResponse.json({ ok: true, deduplicated: true, message: 'Duplicate request ignored.' });
  }
  if (body.idempotencyKey) processedKeys.add(body.idempotencyKey);

  const optedIn = body.recipients.filter((r: { optIn?: boolean }) => r.optIn !== false);
  const waToken = process.env.WHATSAPP_CLOUD_TOKEN;
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const resendKey = process.env.RESEND_API_KEY;

  const isLive = Boolean((waToken && waPhoneId) || resendKey);
  if (!isLive) {
    return NextResponse.json({
      ok: true,
      mode: 'demo',
      count: optedIn.length,
      message: `Scheduled "${body.campaignName}" for ${optedIn.length} recipient(s) in Demo Mode (add API keys in .env.local for live delivery).`
    });
  }

  let sent = 0;
  if ((body.channel === 'email' || body.channel === 'both') && resendKey) {
    const resend = new Resend(resendKey);
    const fromEmail = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';
    for (const r of optedIn) {
      if (!r.email) continue;
      await resend.emails.send({
        from: fromEmail,
        to: r.email,
        subject: body.template?.subject || body.campaignName,
        text: String(body.template?.body || '').replace(/\{\{name\}\}/g, r.name || 'there')
      });
      sent += 1;
    }
  }

  if ((body.channel === 'whatsapp' || body.channel === 'both') && waToken && waPhoneId) {
    for (const r of optedIn) {
      if (!r.phone) continue;
      await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(waPhoneId)}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${waToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: String(r.phone).replace(/[^\d]/g, ''),
          type: 'text',
          text: { body: String(body.template?.body || '').replace(/\{\{name\}\}/g, r.name || 'there') }
        })
      });
      sent += 1;
    }
  }

  return NextResponse.json({
    ok: true,
    mode: 'live',
    count: sent,
    message: `Dispatched ${sent} live message(s) for "${body.campaignName}".`
  });
}
