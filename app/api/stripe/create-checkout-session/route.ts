import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@/lib/supabase/server'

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

    // Create Checkout Session (ONE-TIME PAYMENT)
    const session = await stripe.checkout.sessions.create({
      // 🚨 THE FIX: Disable Managed Payments to bypass the tax code requirement
      managed_payments: { enabled: false },
      
      mode: 'payment',
      
      customer_email: user.email,
      client_reference_id: user.id,
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      success_url: `${siteUrl}/welcome?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/pricing?canceled=true`,
    })

    return NextResponse.json({ url: session.url })
  } catch (error: any) {
    console.error('Stripe Checkout Error:', error.message)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}