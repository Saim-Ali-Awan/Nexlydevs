



import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js'
import { getPostHogClient } from '@/lib/posthog-server'
import { emitPostHogLog } from '@/lib/posthog-logs'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Keep in sync with the pricing page and create-checkout-session route.
const STRIPE_ONE_TIME_PRICE_ID = 'price_1UjIUIKHLis58Vf7mS3lKgg8'

// Service-role client. Webhooks carry no user cookies, so the cookie-based
// client in lib/supabase/server cannot write anything here - RLS blocks it
// with no authenticated user. The service role bypasses RLS, so the key
// must stay server-side only (never a NEXT_PUBLIC_ variable).
function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceRoleKey) {
    throw new Error('Missing Supabase admin configuration')
  }
  return createSupabaseAdmin(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

// Grants hasDuelyAccess to the user who actually bought (bound at checkout
// time via client_reference_id). Idempotent and metadata-preserving.
async function grantLicense(session: Stripe.Checkout.Session, stripe: Stripe) {
  const userId = session.client_reference_id
  if (!userId) {
    console.error('[webhook] checkout completed without client_reference_id - cannot grant license')
    return
  }
  if (session.payment_status !== 'paid') return

  // The event object can omit line items - retrieve the full session.
  const full = await stripe.checkout.sessions.retrieve(session.id, {
    expand: ['line_items'],
  })
  const priceMatch = full.line_items?.data?.some(
    (item) => item.price?.id === STRIPE_ONE_TIME_PRICE_ID
  )
  if (!priceMatch) {
    console.error('[webhook] session did not contain Duely Pro - no grant:', session.id)
    return
  }

  const admin = getAdminClient()
  const { data, error: fetchError } = await admin.auth.admin.getUserById(userId)
  if (fetchError || !data?.user) {
    console.error('[webhook] could not load user for license grant:', fetchError?.message)
    return
  }

  const existing = data.user.user_metadata ?? {}
  if (existing.hasDuelyAccess === true) return

  // Spread-merge: updateUserById replaces the whole metadata object, and a
  // bare { hasDuelyAccess: true } would wipe full_name / avatar_url.
  const { error: updateError } = await admin.auth.admin.updateUserById(userId, {
    user_metadata: { ...existing, hasDuelyAccess: true },
  })
  if (updateError) {
    console.error('[webhook] failed to grant license:', updateError.message)
    emitPostHogLog('error', 'Stripe webhook: failed to grant Duely license', {
      route: '/api/stripe/webhooks',
    })
    return
  }
  console.log('[webhook] Duely Pro license granted to user', userId)

  const posthog = getPostHogClient()
  posthog?.capture({
    distinctId: userId,
    event: 'duely_license_granted',
    properties: { source: 'webhook', product: 'duely_pro', price_usd: 39 },
  })
  await posthog?.flush().catch(() => {})
  emitPostHogLog('info', 'Stripe webhook: Duely license granted', {
    route: '/api/stripe/webhooks',
    product: 'duely_pro',
  })
}

export async function POST(req: Request) {
  const secretKey = process.env.STRIPE_SECRET_KEY
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secretKey || !webhookSecret) {
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 })
  }

  const body = await req.text()
  const signature = (await headers()).get('stripe-signature')
  if (!signature) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 400 })
  }

  const stripe = new Stripe(secretKey)

  let event: Stripe.Event
  try {
    // Verify the request actually came from Stripe.
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
  } catch (err: unknown) {
    console.error('[webhook] signature verification failed:', err)
    return NextResponse.json({ error: 'Webhook signature verification failed' }, { status: 400 })
  }

  try {
    switch (event.type) {
      // License purchase (one-time payment). This is the safety net for
      // buyers who close the tab before returning to /welcome - they still
      // get their license.
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        await grantLicense(event.data.object as Stripe.Checkout.Session, stripe)
        break
      }

      // Dashboard data: a synced invoice got paid.
      case 'invoice.paid': {
        const invoicePaid = event.data.object as Stripe.Invoice
        const { error } = await getAdminClient()
          .from('invoices')
          .update({ status: 'paid' })
          .eq('stripe_invoice_id', invoicePaid.id)
        if (error) {
          console.error('[webhook] failed to mark invoice paid:', error.message)
        } else {
          console.log('[webhook] invoice marked paid:', invoicePaid.id)
        }
        break
      }

      case 'invoice.payment_failed': {
        const invoiceFailed = event.data.object as Stripe.Invoice
        const { error } = await getAdminClient()
          .from('invoices')
          .update({ status: 'failed' })
          .eq('stripe_invoice_id', invoiceFailed.id)
        if (error) {
          console.error('[webhook] failed to mark invoice failed:', error.message)
        } else {
          console.log('[webhook] invoice marked failed:', invoiceFailed.id)
        }
        break
      }

      default:
        // Unhandled event types are acknowledged so Stripe stops retrying.
        break
    }

    return NextResponse.json({ received: true })
  } catch (error: unknown) {
    console.error('[webhook] handler error:', error)
    // 500 makes Stripe retry the event.
    return NextResponse.json({ error: 'Webhook handler failed' }, { status: 500 })
  }
}