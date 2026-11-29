import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@/lib/supabase/server'
import {
  findActiveSubscriptions,
  getSubscriptionPeriodEnd,
} from '@/lib/stripe/subscriptions'

type Action = 'cancel' | 'cancel_now' | 'reactivate'

export async function POST(req: Request) {
  try {
    const secretKey = process.env.STRIPE_SECRET_KEY
    if (!secretKey) {
      return NextResponse.json(
        { error: 'Stripe Secret Key is missing.' },
        { status: 500 }
      )
    }

    const stripe = new Stripe(secretKey)
    const { action } = (await req.json()) as { action?: Action }

    if (action !== 'cancel' && action !== 'cancel_now' && action !== 'reactivate') {
      return NextResponse.json(
        { error: 'Invalid action. Use "cancel", "cancel_now" or "reactivate".' },
        { status: 400 }
      )
    }

    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user?.email) {
      return NextResponse.json(
        { error: 'Unauthorized. Please log in again.' },
        { status: 401 }
      )
    }

    const activeSubs = await findActiveSubscriptions(stripe, user.email)

    if (activeSubs.length === 0) {
      return NextResponse.json(
        { error: 'No active subscription found.' },
        { status: 404 }
      )
    }

    // 'cancel_now' ends the subscription IMMEDIATELY (status becomes
    // 'canceled' and the user loses access right away — they must
    // resubscribe to regain access).
    // 'cancel' schedules cancellation at the end of the current period.
    // 'reactivate' removes the scheduled cancellation.
    const updated = await Promise.all(
      activeSubs.map((sub) =>
        action === 'cancel_now'
          ? stripe.subscriptions.cancel(sub.id)
          : stripe.subscriptions.update(sub.id, {
              cancel_at_period_end: action === 'cancel',
            })
      )
    )

    const first = updated[0]
    const periodEnd = getSubscriptionPeriodEnd(first)

    return NextResponse.json({
      ok: true,
      action,
      canceled: action === 'cancel_now',
      cancelAt: periodEnd ? periodEnd.toISOString() : null,
      updatedCount: updated.length,
    })
  } catch (error: any) {
    console.error('Subscription action error:', error.message)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}