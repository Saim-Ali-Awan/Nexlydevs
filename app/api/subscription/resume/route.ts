import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import Stripe from 'stripe'

export async function POST() {
  try {
    const secretKey = process.env.STRIPE_SECRET_KEY
    if (!secretKey) return NextResponse.json({ error: 'Missing Stripe Key' }, { status: 500 })
    
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const stripe = new Stripe(secretKey)

    // 1. Find Customer
    const customers = await stripe.customers.list({ email: user.email, limit: 10 })
    if (customers.data.length === 0) {
      return NextResponse.json({ error: 'No Stripe customer found' }, { status: 404 })
    }

    // 2. Find Active Sub
    let activeSubId = null
    for (const customer of customers.data) {
      const subs = await stripe.subscriptions.list({ customer: customer.id, status: 'all', limit: 10 })
      const validSub = subs.data.find((s) => ['active', 'trialing', 'past_due'].includes(s.status))
      if (validSub) {
        activeSubId = validSub.id
        break
      }
    }

    if (!activeSubId) {
      return NextResponse.json({ error: 'No active subscription found' }, { status: 404 })
    }

    // 3. Resume the subscription (set cancel_at_period_end to false)
    await stripe.subscriptions.update(activeSubId, {
      cancel_at_period_end: false,
    })
    
    console.log(` [API] Resumed subscription: ${activeSubId}`)
    return NextResponse.json({ success: true })

  } catch (error: any) {
    console.error(" [API] RESUME ERROR:", error.message)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}