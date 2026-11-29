import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { findActiveSubscriptions } from '@/lib/stripe/subscriptions'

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

    // 1. Verify the logged-in user
    const supabase = await createServerClient()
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

    // 2. END-TO-END CANCEL: fully cancel every active Stripe subscription
    //    BEFORE touching the account, so the user is never charged for a
    //    deleted account. This ends the subscriptions immediately
    //    (status becomes 'canceled').
    const activeSubs = await findActiveSubscriptions(stripe, user.email)

    const cancelResults = await Promise.allSettled(
      activeSubs.map((sub) => stripe.subscriptions.cancel(sub.id))
    )

    if (cancelResults.some((result) => result.status === 'rejected')) {
      // Refuse to delete the account while a subscription is still live.
      return NextResponse.json(
        {
          error:
            'We could not cancel your Stripe subscription, so your account was NOT deleted. Please try again or contact support.',
        },
        { status: 500 }
      )
    }

    // 3. Remove the subscription rows from our database
    //    (The Stripe webhook may re-insert a 'canceled' tombstone row a few
    //    seconds later — that is harmless.)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Server configuration error.' },
        { status: 500 }
      )
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)
    await supabaseAdmin.from('subscriptions').delete().eq('user_id', user.id)

    // 4. Delete the auth user (requires the service role key)
    const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(
      user.id
    )
    if (deleteError) {
      return NextResponse.json(
        { error: `Failed to delete account: ${deleteError.message}` },
        { status: 500 }
      )
    }

    return NextResponse.json({ ok: true })
  } catch (error: any) {
    console.error('Delete account error:', error.message)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}