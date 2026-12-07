import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@/lib/supabase/server'
import { getPostHogClient } from '@/lib/posthog-server'
import { emitPostHogLog } from '@/lib/posthog-logs'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Keep in sync with the pricing page and create-checkout-session route.
// Public identifier (not a secret) - safe to hardcode.
const STRIPE_ONE_TIME_PRICE_ID = 'price_1UjIUIKHLis58Vf7mS3lKgg8'

// Lightweight in-memory rate limit per server instance. Blocks cheap probing
// of other people's session ids. For multi-instance deployments, move this
// to Upstash/Redis later - the interface stays the same.
const WINDOW_MS = 60_000
const MAX_ATTEMPTS = 10
const attempts = new Map<string, { count: number; resetAt: number }>()

function rateLimited(key: string): boolean {
  const now = Date.now()
  if (attempts.size > 10_000) {
    for (const [k, e] of attempts) {
      if (now > e.resetAt) attempts.delete(k)
    }
  }
  const entry = attempts.get(key)
  if (!entry || now > entry.resetAt) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS })
    return false
  }
  entry.count += 1
  return entry.count > MAX_ATTEMPTS
}

export async function POST(req: NextRequest) {
  try {
    const secretKey = process.env.STRIPE_SECRET_KEY
    if (!secretKey) {
      return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 })
    }

    let body: { sessionId?: unknown }
    try {
      body = await req.json()
    } catch {
      return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
    }
    const sessionId = body.sessionId
    if (typeof sessionId !== 'string' || !/^cs_(test|live)_[A-Za-z0-9]{10,}$/.test(sessionId)) {
      return NextResponse.json({ error: 'Invalid payment reference.' }, { status: 400 })
    }

    // Identify the caller BEFORE any expensive work.
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        {
          error:
            'Your login session expired while returning from payment. Please log back in, then contact support if your access is missing.',
        },
        { status: 401 }
      )
    }

    // Rate limit per account.
    if (rateLimited(user.id)) {
      return NextResponse.json(
        { error: 'Too many verification attempts. Please wait a minute and try again, or contact support.' },
        { status: 429 }
      )
    }

    // Idempotent fast path: refresh or retry after a successful grant.
    if (user.user_metadata?.hasDuelyAccess === true) {
      return NextResponse.json({ success: true, alreadyGranted: true })
    }

    const stripe = new Stripe(secretKey)
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['line_items'],
    })

    // OWNERSHIP: the session must belong to the account asking for the
    // license. This is the line that stops anyone re-posting another
    // customer's session id to steal a license.
    if (session.client_reference_id !== user.id) {
      return NextResponse.json(
        {
          error:
            'This payment belongs to a different account. A Duely license is only granted to the account that made the purchase.',
        },
        { status: 403 }
      )
    }

    if (session.status !== 'complete' || session.payment_status !== 'paid') {
      return NextResponse.json(
        {
          error: `Checkout not complete. Current status: ${session.status}. If you believe this is wrong, contact support.`,
        },
        { status: 400 }
      )
    }

    // PRODUCT: the session must actually contain Duely Pro at our price,
    // not some other item from this Stripe account.
    const priceMatch = session.line_items?.data?.some(
      (item) => item.price?.id === STRIPE_ONE_TIME_PRICE_ID
    )
    if (!priceMatch) {
      return NextResponse.json(
        { error: 'This payment does not match the Duely Pro product.' },
        { status: 400 }
      )
    }

    // Spread-merge, never overwrite: user_metadata can already hold
    // full_name, avatar_url, etc. A bare { hasDuelyAccess: true } would
    // wipe them (GoTrue replaces the whole object).
    const { error: updateError } = await supabase.auth.updateUser({
      data: { ...user.user_metadata, hasDuelyAccess: true },
    })

    if (updateError) {
      console.error('[verify] failed to grant access:', updateError.message)
      emitPostHogLog('error', 'License verification: failed to update account metadata', {
        route: '/api/verify',
      })
      return NextResponse.json(
        {
          error:
            'Payment verified, but we could not update your account. Please contact support with your payment reference.',
        },
        { status: 500 }
      )
    }

    const posthog = getPostHogClient()
    posthog?.capture({
      distinctId: user.id,
      event: 'duely_license_granted',
      properties: { source: 'verify', product: 'duely_pro', price_usd: 39 },
    })
    await posthog?.flush().catch(() => {})
    emitPostHogLog('info', 'License verification: Duely license granted', {
      route: '/api/verify',
      product: 'duely_pro',
    })

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    // Never echo raw Stripe errors to the client.
    console.error('[verify] unexpected error:', error)
    return NextResponse.json(
      {
        error:
          'We could not verify this payment. If you were charged, contact support with your payment reference.',
      },
      { status: 500 }
    )
  }
}