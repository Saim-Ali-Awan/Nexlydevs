/**
 * Transactional email transport for Duely.
 *
 * Uses Resend (https://resend.com) through its REST API with plain `fetch`,
 * so you do NOT need to install any new npm package.
 *
 * Add these to your .env.local:
 *   RESEND_API_KEY=re_xxxxxxxxxxxx
 *   EMAIL_FROM="Duely <billing@yourdomain.com>"   (optional)
 *
 * IMPORTANT:
 *   Resend's test sender "onboarding@resend.dev" can only deliver to the
 *   email address that owns your Resend account. To email EVERY user you
 *   must verify your domain in the Resend dashboard (DNS records) and use
 *   it in EMAIL_FROM, e.g. "Duely <billing@duely.app>".
 *
 * sendEmail() never throws — it returns { ok: false, error } instead, so a
 * failed email can never take down the Stripe webhook (which must always
 * answer 200, otherwise Stripe keeps retrying the event).
 */

export interface SendEmailInput {
  to: string
  subject: string
  html: string
  /** Optional plain-text version (better deliverability). */
  text?: string
  /** Optional Reply-To header, e.g. your support inbox. */
  replyTo?: string
}

export interface SendEmailResult {
  ok: boolean
  id?: string
  error?: string
}

const RESEND_ENDPOINT = 'https://api.resend.com/emails'
const DEFAULT_FROM = 'Nexlydevs <onboarding@resend.dev>'

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY

  if (!apiKey) {
    return {
      ok: false,
      error:
        'RESEND_API_KEY is not set — the email was not sent. Add it to .env.local (see lib/emails/send.ts header).',
    }
  }

  const payload: Record<string, unknown> = {
    from: process.env.EMAIL_FROM || DEFAULT_FROM,
    to: [input.to],
    subject: input.subject,
    html: input.html,
  }

  if (input.text) payload.text = input.text
  if (input.replyTo) payload.reply_to = input.replyTo

  try {
    const res = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    if (!res.ok) {
      const detail = await res.text().catch(() => '')
      return { ok: false, error: `Resend responded with ${res.status}: ${detail}` }
    }

    const data = (await res.json().catch(() => ({}))) as { id?: string }
    return { ok: true, id: data.id }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}