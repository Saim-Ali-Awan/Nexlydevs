import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@/lib/supabase/server'

/**
 * Subscription states that should prevent a second checkout.
 * - active     → paid and running
 * - trialing   → inside a free trial, already a customer
 * - past_due   → payment failed but subscription is still live; re-subscribing
 *                would double-charge them
 */
const ACTIVE_STATUSES: Stripe.Subscription.Status[] = [
  'active',
  'trialing',
  'past_due',
]

async function findActiveSubscription(
  stripe: Stripe,
  email: string
): Promise<Stripe.Subscription | null> {
  // 1. Find any Stripe customer with this email
  const customers = await stripe.customers.list({ email, limit: 10 })
  if (customers.data.length === 0) return null

  // 2. Look for an active subscription on any of those customers
  for (const customer of customers.data) {
    const subs = await stripe.subscriptions.list({
      customer: customer.id,
      status: 'all',
      limit: 10,
    })
    const active = subs.data.find((s) => ACTIVE_STATUSES.includes(s.status))
    if (active) return active
  }
  return null
}

export async function POST(req: Request) {
  try {
    const secretKey = process.env.STRIPE_SECRET_KEY
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || ''

    if (!secretKey) {
      return NextResponse.json(
        { error: 'Stripe Secret Key is missing.' },
        { status: 500 }
      )
    }

    const stripe = new Stripe(secretKey)
    const { priceId } = await req.json()

    if (!priceId) {
      return NextResponse.json(
        { error: 'Price ID is required.' },
        { status: 400 }
      )
    }

    // Verify User
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized. Please log in again.' },
        { status: 401 }
      )
    }

    // ✅ Already subscribed? Send them to the welcome page, not checkout.
    if (user.email) {
      const existing = await findActiveSubscription(stripe, user.email)
      if (existing) {
        const planName =
          existing.items.data[0]?.price?.nickname ||
          existing.items.data[0]?.price?.id ||
          'active'

        return NextResponse.json({
          url: `${siteUrl}/duely?already=true`,
          alreadySubscribed: true,
          plan: planName,
        })
      }
    }

    // Create Checkout Session (first-time subscribers only)
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      managed_payments: { enabled: false },
      allowed_payment_method_types: ['card'],
      customer_email: user.email,
      client_reference_id: user.id,
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      success_url: `${siteUrl}/duely?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/pricing?canceled=true`,
    })

    return NextResponse.json({ url: session.url })
  } catch (error: any) {
    console.error('Stripe Checkout Error:', error.message)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}