import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Server-side source of truth for WHAT is being sold.
const STRIPE_ONE_TIME_PRICE_ID = 'price_1UjIUIKHLis58Vf7mS3lKgg8'

export async function POST(req: NextRequest) {
  // Every failure names its stage. In dev, the toast shows the raw cause too.
  const fail = (stage: string, status: number, message: string, detail?: unknown) => {
    const extra =
      process.env.NODE_ENV !== 'production' && detail !== undefined
        ? ` [stage ${stage}: ${String(detail)}]`
        : ''
    console.error(`[checkout] failed at ${stage}:`, detail ?? message)
    return NextResponse.json({ error: `${message}${extra}` }, { status })
  }

  try {
    const secretKey = process.env.STRIPE_SECRET_KEY
    if (!secretKey) {
      return fail('env', 500, 'STRIPE_SECRET_KEY missing - add it to .env.local and RESTART the dev server.')
    }

    // ---- Stage 1: Supabase auth (isolated so we see it fail on its own) ----
    const supabase = await createClient()
    const { data: authData, error: authError } = await supabase.auth.getUser()
    if (authError) {
      return fail('auth', 401, 'Login session problem. Log out and log back in, then retry.', authError.message)
    }
    const user = authData.user
    if (!user) {
      return fail('auth', 401, 'Please log in before checking out.')
    }
    if (user.user_metadata?.hasDuelyAccess === true) {
      return fail('owned', 409, 'This account already owns Duely Pro.')
    }

    // ---- Stage 2: request body ----
    let body: { priceId?: string } = {}
    try {
      body = await req.json()
    } catch {
      // handled by the check below
    }
    if (body.priceId !== STRIPE_ONE_TIME_PRICE_ID) {
      return fail('price', 400, 'Invalid price selected.')
    }

    // ---- Stage 3: resolve redirect origin ----
    // Guard against the literal string "null" and malformed origins -
    // an invalid success_url makes sessions.create throw.
    const rawOrigin = req.headers.get('origin')
    const headerOrigin =
      rawOrigin && rawOrigin !== 'null' && rawOrigin.startsWith('http') ? rawOrigin : null
    const origin = process.env.NEXT_PUBLIC_SITE_URL || headerOrigin || req.nextUrl.origin

    // ---- Stage 4: email guard ----
    // "" or whitespace emails make Stripe throw "Invalid email address"
    // which used to land in the generic catch. Never send a broken one.
    const email = typeof user.email === 'string' ? user.email.trim() : ''
    const emailLooksValid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)

    // ---- Stage 5: create the session ----
    const stripe = new Stripe(secretKey)
    let session: Stripe.Checkout.Session
    try {
      // FIX for "line_items[0] is invalid: product tax code is missing":
      // Managed Payments is now ON by default for new Stripe accounts, and it
      // requires the product behind every line item to carry a tax_code. The
      // product behind STRIPE_ONE_TIME_PRICE_ID doesn't have one yet, so we
      // disable Managed Payments for THIS session (classic Checkout behavior).
      //
      // Long-term alternative: set a Product tax code on the product in the
      // Stripe Dashboard (Product catalog -> edit product -> Product tax code,
      // e.g. txcd_10000000 for software/digital), then remove this line.
      //
      // The cast is on purpose: older stripe-node typings don't know the
      // managed_payments param yet, but the Stripe API accepts it either way.
      const params = {
        mode: 'payment',
        line_items: [{ price: STRIPE_ONE_TIME_PRICE_ID, quantity: 1 }],
        managed_payments: { enabled: false },
        client_reference_id: user.id,
        customer_email: emailLooksValid ? email : undefined, // if invalid, Checkout asks for it instead of crashing
        success_url: `${origin}/welcome?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/pricing`,
      } as Stripe.Checkout.SessionCreateParams

      session = await stripe.checkout.sessions.create(params)
    } catch (e) {
      return fail('stripe-create', 500, 'Stripe rejected the checkout session.', (e as Error).message)
    }

    if (!session.url) {
      return fail('stripe-url', 500, 'Stripe returned no checkout URL.')
    }

    return NextResponse.json({ url: session.url })
  } catch (error: unknown) {
    return fail('unknown', 500, 'Could not start checkout.', (error as Error)?.message)
  }
}