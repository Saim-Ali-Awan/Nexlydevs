// app/api/account/webhooks/stripe/route.ts
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import Stripe from 'stripe'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(req: Request) {
  //Instantiate everything inside the handler — runs at request time only
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const stripeKey = process.env.STRIPE_SECRET_KEY
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('[webhook] Missing Supabase env vars')
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 })
  }
  if (!stripeKey || !webhookSecret) {
    console.error('[webhook] Missing Stripe env vars')
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 })
  }

  const stripe = new Stripe(stripeKey)
  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // ... rest of your webhook logic
}