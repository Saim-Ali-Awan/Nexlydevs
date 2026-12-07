import { NextResponse } from 'next/server'
import Stripe from 'stripe'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const STRIPE_ONE_TIME_PRICE_ID = 'price_1UjIUIKHLis58Vf7mS3lKgg8'

export async function GET() {
  const report: string[] = []
  let ok = true

  // 1. Is the key set, and is the format right?
  const secretKey = process.env.STRIPE_SECRET_KEY
  if (!secretKey) {
    report.push('1. FAIL - STRIPE_SECRET_KEY is not set. Add it to .env.local, then RESTART the dev server - env vars only load at startup, editing the file is not enough.')
    return NextResponse.json({ ok: false, report })
  }
  const isTest = secretKey.startsWith('sk_test_')
  const isLive = secretKey.startsWith('sk_live_')
  if (!isTest && !isLive) {
    report.push(`1. FAIL - STRIPE_SECRET_KEY starts with "${secretKey.slice(0, 8)}" - that is not a valid key format. Check for quotes or spaces around the value in .env.local, then RESTART.`)
    return NextResponse.json({ ok: false, report })
  }
  report.push(`1. OK - STRIPE_SECRET_KEY is present. Mode: ${isTest ? 'TEST' : 'LIVE'}.`)

  // 2. Is the key valid AND does the price exist in this mode? One call answers both.
  const stripe = new Stripe(secretKey)
  let price: Stripe.Price | null = null
  try {
    price = await stripe.prices.retrieve(STRIPE_ONE_TIME_PRICE_ID)
    report.push(`2. OK - key is valid and the price exists in ${isTest ? 'TEST' : 'LIVE'} mode.`)
  } catch (err) {
    ok = false
    const msg = (err as Error).message ?? 'unknown'
    if (/invalid api key/i.test(msg)) {
      report.push(`2. FAIL - Stripe rejected the key: "${msg}". Get a fresh key from Stripe Dashboard - Developers - API keys, put it in .env.local, RESTART.`)
    } else if (/no such price|no such object/i.test(msg)) {
      report.push(`2. FAIL - price ${STRIPE_ONE_TIME_PRICE_ID} does NOT exist in ${isTest ? 'TEST' : 'LIVE'} mode - your price id and your key are in different modes. FIX: in Stripe, toggle Test mode (top right) to match your key, create a $39 one-time price THERE, and use that id in this file, the pricing page, verify route, and webhook route.`)
    } else {
      report.push(`2. FAIL - Stripe call failed: "${msg}".`)
    }
    return NextResponse.json({ ok, report })
  }

  // 3. Price properties
  if (price.active) {
    report.push('3. OK - price is active.')
  } else {
    ok = false
    report.push('3. FAIL - price is archived. Unarchive it in Stripe, or create a new one.')
  }

  if (price.type === 'one_time') {
    report.push('4. OK - price is one_time, correct for payment mode.')
  } else {
    ok = false
    report.push('4. FAIL - price is recurring - payment mode requires a one-time price.')
  }

  report.push(`5. INFO - price amount: ${(price.unit_amount ?? 0) / 100} ${price.currency?.toUpperCase()}. Expected 39 USD - if different, this is the wrong price id.`)

  if (ok) {
    report.push('Stripe config is fully working. The failure is in the auth/Supabase part of the checkout route - paste the exact toast text and the [checkout] line from the dev terminal back to me.')
  }

  return NextResponse.json({ ok, report })
}