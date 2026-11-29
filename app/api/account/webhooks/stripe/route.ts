import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { sendSubscriptionPurchaseEmail } from '@/lib/emails/subscription-purchase'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)
const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET!

// Use service role key to bypass RLS and securely update database
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

/**
 * Stripe moved `current_period_end` from the Subscription object to its
 * SubscriptionItems in newer API versions, so `subscription.current_period_end`
 * no longer type-checks. Read it from the first item and fall back to the
 * legacy top-level field for subscriptions on older API versions.
 */
function getPeriodEndTimestamp(subscription: Stripe.Subscription): number | null {
  const items = subscription.items.data as (Stripe.SubscriptionItem & {
    current_period_end?: number | null
  })[]

  const item = items[0]
  if (item && typeof item.current_period_end === 'number') {
    return item.current_period_end
  }

  const legacy = (subscription as Stripe.Subscription & {
    current_period_end?: number | null
  }).current_period_end

  return typeof legacy === 'number' ? legacy : null
}

/**
 * Best-effort guard so a RETRIED checkout event does not email the same
 * user twice. Stripe re-delivers webhooks for up to ~3 days when it does
 * not receive a 2xx, and a lost response is always possible.
 * Kept in memory per server instance; if you want it bullet-proof you can
 * persist the session ids in a small table instead.
 */
const emailedCheckoutSessions = new Map<string, number>()
const EMAIL_DEDUPE_TTL_MS = 24 * 60 * 60 * 1000

function shouldSendPurchaseEmail(sessionId: string): boolean {
  const now = Date.now()

  // Bound memory usage on long-lived instances
  if (emailedCheckoutSessions.size > 500) {
    for (const [id, at] of emailedCheckoutSessions) {
      if (now - at > EMAIL_DEDUPE_TTL_MS) emailedCheckoutSessions.delete(id)
    }
  }

  if (emailedCheckoutSessions.has(sessionId)) return false
  emailedCheckoutSessions.set(sessionId, now)
  return true
}

export async function POST(req: Request) {
  const body = await req.text()

  // Next.js 15+: `headers()` is async and must be awaited before use
  const headerList = await headers()
  const sig = headerList.get('stripe-signature')!

  let event: Stripe.Event

  try {
    event = stripe.webhooks.constructEvent(body, sig, endpointSecret)
  } catch (err: any) {
    return NextResponse.json({ error: `Webhook Error: ${err.message}` }, { status: 400 })
  }

  // ------------------------------------------------------------------
  // A user just BOUGHT a subscription.
  //
  // `checkout.session.completed`        -> card payments (the normal case)
  // `checkout.session.async_payment_succeeded` -> delayed methods (bank
  //    debit etc.) — same payload shape, so both can share this block.
  // ------------------------------------------------------------------
  if (
    event.type === 'checkout.session.completed' ||
    event.type === 'checkout.session.async_payment_succeeded'
  ) {
    const session = event.data.object as Stripe.Checkout.Session

    // Only subscription checkouts (skips one-time payments if you add them)
    if (session.subscription && session.mode === 'subscription') {
      // Retrieve the subscription details from Stripe
      const subscription = await stripe.subscriptions.retrieve(
        session.subscription as string
      )
      const periodEnd = getPeriodEndTimestamp(subscription)

      // Upsert the subscription into Supabase
      await supabaseAdmin.from('subscriptions').upsert({
        id: subscription.id,
        user_id: session.client_reference_id,
        status: subscription.status,
        price_id: subscription.items.data[0].price.id,
        current_period_end:
          periodEnd !== null ? new Date(periodEnd * 1000).toISOString() : null,
      })

      // NEW: send the purchase confirmation email.
      // - 'unpaid' means the money has not arrived yet (async payment);
      //   the async_payment_succeeded event above will handle it later.
      // - A failure here is logged but NEVER fails the webhook, so Stripe
      //   does not retry and duplicate the upsert above.
      if (session.payment_status !== 'unpaid' && shouldSendPurchaseEmail(session.id)) {
        const result = await sendSubscriptionPurchaseEmail({
          stripe,
          session,
          subscription,
        })

        if (!result.ok) {
          console.error('[stripe webhook] purchase email not sent:', result.error)
        } else {
          console.log(`[stripe webhook] purchase email sent (${result.id ?? 'no id'})`)
        }
      }
    }
  }

  if (
    event.type === 'customer.subscription.deleted' ||
    event.type === 'customer.subscription.updated'
  ) {
    const subscription = event.data.object as Stripe.Subscription
    const periodEnd = getPeriodEndTimestamp(subscription)

    // Update status (e.g., if they cancel, status becomes 'canceled')
    await supabaseAdmin.from('subscriptions').upsert({
      id: subscription.id,
      user_id: subscription.metadata.user_id, // Ensure metadata is passed
      status: subscription.status,
      price_id: subscription.items.data[0].price.id,
      current_period_end:
        periodEnd !== null ? new Date(periodEnd * 1000).toISOString() : null,
    })
  }

  return NextResponse.json({ received: true })
}