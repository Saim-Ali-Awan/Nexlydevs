/**
 * Email templates for Duely.
 *
 * Pure functions — no I/O — so they are trivial to reuse and test.
 * All dynamic values are HTML-escaped, and the layout uses tables with
 * inline styles because that is what email clients (Gmail, Outlook, ...)
 * actually render reliably.
 */

export interface SubscriptionPurchaseEmailData {
  customerName: string | null
  /** Stripe product name, e.g. "Pro Monthly". Null when it could not be resolved. */
  planName: string | null
  /** e.g. "$12.00" — null when the price could not be resolved. */
  priceLabel: string | null
  /** Billing interval of the purchased price, e.g. "month". */
  interval: string | null
  /** When the current billing period ends (trial end while trialing). */
  renewalDate: Date | null
  isTrial: boolean
  trialEnd: Date | null
}

export interface RenderedEmail {
  subject: string
  html: string
  text: string
}

/**
 * Stripe stores amounts in the smallest currency unit (cents for USD).
 * Some currencies have no decimal part at all — do not divide those by 100.
 */
const ZERO_DECIMAL_CURRENCIES = new Set([
  'bif', 'clp', 'djf', 'gnf', 'jpy', 'kmf', 'krw', 'mag',
  'pyg', 'rwf', 'ugx', 'vnd', 'vuv', 'xaf', 'xof',
])

const CURRENCY_SYMBOLS: Record<string, string> = {
  usd: '$',
  eur: '€',
  gbp: '£',
  inr: '₹',
  jpy: '¥',
  krw: '₩',
  vnd: '₫',
  aud: 'A$',
  cad: 'C$',
  nzd: 'NZ$',
  sgd: 'S$',
}

/** "999, 'usd'" -> "$9.99"; "1000, 'jpy'" -> "¥1,000". */
export function formatPrice(unitAmount: number, currency: string): string {
  const code = currency.toLowerCase()
  const zeroDecimal = ZERO_DECIMAL_CURRENCIES.has(code)
  const amount = zeroDecimal ? unitAmount : unitAmount / 100
  const formatted = zeroDecimal
    ? amount.toLocaleString('en-US')
    : amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  const symbol = CURRENCY_SYMBOLS[code]
  return symbol ? `${symbol}${formatted}` : `${code.toUpperCase()} ${formatted}`
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatDate(date: Date): string {
  // UTC so the date never shifts by one day depending on the server timezone
  return date.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function detailRow(label: string, value: string): string {
  return (
    '<tr>' +
    `<td style="padding:10px 16px;color:#64748b;font-size:13px;font-weight:700;white-space:nowrap;vertical-align:top;">${escapeHtml(label)}</td>` +
    `<td style="padding:10px 16px;color:#0f172a;font-size:14px;font-weight:600;text-align:right;">${escapeHtml(value)}</td>` +
    '</tr>'
  )
}

/**
 * Purchase confirmation email sent right after a user buys any subscription.
 * Renders a trial variant automatically when isTrial is true.
 */
export function subscriptionPurchaseEmail(
  data: SubscriptionPurchaseEmailData
): RenderedEmail {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '')

  const name = data.customerName?.trim() || null
  const plan = data.planName?.trim() || null
  const greeting = name ? `Hi ${name},` : 'Hi there,'

  const perInterval = data.interval ? ` per ${data.interval}` : ''
  const priceText = data.priceLabel ? `${data.priceLabel}${perInterval}` : null
  const trialEndText = data.trialEnd ? formatDate(data.trialEnd) : null
  const renewalText = data.renewalDate ? formatDate(data.renewalDate) : null

  const heading = data.isTrial ? 'Your free trial has started' : 'Your subscription is active'
  const subject = data.isTrial
    ? plan
      ? `Your Duely ${plan} free trial has started`
      : 'Your Duely free trial has started'
    : plan
      ? `Your Duely ${plan} plan is now active`
      : 'Your Duely subscription is now active'

  const intro = data.isTrial
    ? `${greeting} your Duely${plan ? ` ${plan}` : ''} free trial is now live` +
      `${trialEndText ? ` until ${trialEndText}` : ''}. Explore everything Duely has to offer — your card has not been charged yet.`
    : `${greeting} thanks for subscribing to Duely. Your payment went through and your` +
      `${plan ? ` ${plan}` : ''} plan is active from this moment on.`

  const rows: Array<[string, string]> = []
  if (plan) rows.push(['Plan', plan])
  if (priceText) {
    rows.push(['Price', data.isTrial ? `${priceText} after your trial` : priceText])
  }
  if (data.isTrial && trialEndText) rows.push(['Trial ends', trialEndText])
  if (renewalText) {
    rows.push([data.isTrial ? 'First charge on' : 'Renews on', renewalText])
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f1f5f9;">
<tr><td align="center" style="padding:32px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border-radius:12px;box-shadow:0 1px 3px rgba(15,23,42,0.08);overflow:hidden;">
<tr><td style="background-color:#0f172a;padding:22px 32px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr>
<td style="font-size:20px;font-weight:700;color:#ffffff;letter-spacing:0.5px;">Duely</td>
<td align="right" style="font-size:12px;color:#94a3b8;text-transform:uppercase;letter-spacing:1.5px;">Billing</td>
</tr>
</table>
</td></tr>
<tr><td style="padding:36px 32px 8px 32px;">
<h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;color:#0f172a;">${escapeHtml(heading)}</h1>
<p style="margin:0;font-size:15px;line-height:1.6;color:#475569;">${escapeHtml(intro)}</p>
</td></tr>
<tr><td style="padding:24px 32px 8px 32px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
 ${rows.map(([label, value]) => detailRow(label, value)).join('\n')}
</table>
</td></tr>
<tr><td align="center" style="padding:28px 32px 8px 32px;">
<a href="${appUrl}/settings" style="display:inline-block;background-color:#4f46e5;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:14px 32px;border-radius:8px;">Manage your subscription</a>
</td></tr>
<tr><td align="center" style="padding:6px 32px 28px 32px;">
<p style="margin:0;font-size:13px;line-height:1.5;color:#94a3b8;">Pause, resume or cancel anytime from Settings &rarr; Billing.</p>
</td></tr>
<tr><td style="padding:20px 32px;border-top:1px solid #e2e8f0;">
<p style="margin:0 0 6px;font-size:12px;line-height:1.5;color:#94a3b8;">Duely by NexlyDevs</p>
<p style="margin:0;font-size:12px;line-height:1.5;color:#94a3b8;">Questions about your bill? <a href="${appUrl}/contact" style="color:#4f46e5;text-decoration:none;">Contact support</a></p>
<p style="margin:6px 0 0;font-size:12px;line-height:1.5;color:#cbd5e1;">This is an automated message about a purchase you made on Duely.</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`

  const textLines = [
    heading,
    '',
    intro,
    '',
    'PLAN DETAILS',
    ...rows.map(([label, value]) => `${label}: ${value}`),
    '',
    `Manage your subscription: ${appUrl}/settings`,
    'Pause, resume or cancel anytime from Settings > Billing.',
    '',
    `Questions about your bill? Contact us: ${appUrl}/contact`,
    '',
    'Duely by NexlyDevs',
    'This is an automated message about a purchase you made on Duely.',
  ]

  return { subject, html, text: textLines.join('\n') }
}