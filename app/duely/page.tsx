import { redirect } from 'next/navigation'
import Stripe from 'stripe'
import { createClient } from '@/lib/supabase/server'
import { findActiveSubscriptions } from '@/lib/stripe/subscriptions'
import { DuelySuccessClient } from './duely-success-client'

export const dynamic = 'force-dynamic'

export default async function DuelySuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string; already?: string }>
}) {
  const params = await searchParams
  const sessionId = params.session_id

  const secretKey = process.env.STRIPE_SECRET_KEY
  if (!secretKey) redirect('/')

  const stripe = new Stripe(secretKey)

  // ── Path 1: fresh checkout, verify the Stripe session ────────────
  if (sessionId) {
    let session: Stripe.Checkout.Session | null = null
    try {
      session = await stripe.checkout.sessions.retrieve(sessionId)
    } catch {
      session = null
    }
    if (!session || session.status !== 'complete') redirect('/')

    const email =
      session.customer_details?.email ?? session.customer_email ?? null
    return <DuelySuccessClient email={email} alreadySubscribed={false} />
  }

  // ── Path 2: authenticated subscriber, no session_id needed ───────
  // Covers: navbar "Duely Dashboard" click, /duely?already=true,
  // and direct visits by logged-in paying users.
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user?.email) redirect('/')

  const activeSubs = await findActiveSubscriptions(stripe, user.email)
  if (activeSubs.length === 0) redirect('/')

  return <DuelySuccessClient email={user.email} alreadySubscribed={true} />
}