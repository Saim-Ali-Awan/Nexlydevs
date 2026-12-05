import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(req: Request) {
  try {
    const secretKey = process.env.STRIPE_SECRET_KEY
    if (!secretKey) {
      return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 })
    }

    const { sessionId } = await req.json()
    if (!sessionId) {
      return NextResponse.json({ error: 'Session ID is missing' }, { status: 400 })
    }

    const stripe = new Stripe(secretKey)
    const session = await stripe.checkout.sessions.retrieve(sessionId)

    // status === 'complete' is the correct gate: it passes for paid
    // and for trial/zero-amount sessions. payment_status alone fails for trials.
    if (session.status !== 'complete') {
      return NextResponse.json(
        { error: `Checkout not complete. Status: ${session.status}` },
        { status: 400 }
      )
    }

    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: 'User session not found. Please log in again.' },
        { status: 401 }
      )
    }

    // If already granted, succeed idempotently (Stripe retries / reloads)
    if (user.user_metadata?.hasDuelyAccess === true) {
      return NextResponse.json({ success: true, alreadyGranted: true })
    }

    const { error: updateError } = await supabase.auth.updateUser({
      data: { hasDuelyAccess: true },
    })

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message ?? 'Unknown error' },
      { status: 500 }
    )
  }
}