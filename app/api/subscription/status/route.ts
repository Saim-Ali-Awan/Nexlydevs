import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import Stripe from 'stripe'

export const dynamic = 'force-dynamic'

const ACTIVE_STATUSES: Stripe.Subscription.Status[] = [
  'active',
  'trialing',
  'past_due',
]

export async function GET() {
  try {
    const secretKey = process.env.STRIPE_SECRET_KEY
    if (!secretKey) {
      console.log('[API] Missing STRIPE_SECRET_KEY in .env.local')
      return NextResponse.json({ isSubscribed: false, error: 'Missing Stripe Key' })
    }

    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user?.email) {
      console.log('[API] User not logged in or missing email')
      return NextResponse.json({ isSubscribed: false, error: 'Unauthorized' })
    }

    console.log(`[API] Checking Stripe for: ${user.email}`)

    const stripe = new Stripe(secretKey)

    const customers = await stripe.customers.list({ email: user.email, limit: 10 })
    console.log(`[API] Found ${customers.data.length} Stripe customers for this email.`)

    if (customers.data.length === 0) {
      console.log('[API] No Stripe customer found with this email. Did you use a different email at checkout?')
      return NextResponse.json({ isSubscribed: false })
    }

    // FIX: type is now explicitly Stripe.Subscription | null, not null
    let activeSub: Stripe.Subscription | null = null

    for (const customer of customers.data) {
      const subs = await stripe.subscriptions.list({
        customer: customer.id,
        status: 'all',
        limit: 10,
      })

      subs.data.forEach((sub) => {
        console.log(`[API] Found Subscription: ${sub.id} | Status: ${sub.status}`)
      })

      const validSub = subs.data.find((s) => ACTIVE_STATUSES.includes(s.status))
      if (validSub) {
        activeSub = validSub
        break
      }
    }

    if (activeSub) {
      console.log('[API] Found an ACTIVE subscription!')
      return NextResponse.json({
        isSubscribed: true,
        cancelAtPeriodEnd: activeSub.cancel_at_period_end,
      })
    }

    console.log('[API] Found customers, but NO active/trialing subscriptions.')
    return NextResponse.json({ isSubscribed: false })
  } catch (error: any) {
    console.error('[API] CRITICAL ERROR:', error?.message ?? error)
    return NextResponse.json({ isSubscribed: false, error: error?.message ?? 'Unknown error' })
  }
}