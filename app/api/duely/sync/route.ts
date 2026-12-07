import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { getPostHogClient } from '@/lib/posthog-server'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

export async function POST() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user || !user.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const customers = await stripe.customers.list({ email: user.email, limit: 1 })
    if (customers.data.length === 0) {
      return NextResponse.json({ error: 'No Stripe customer found for this email.' })
    }

    const stripeInvoices = await stripe.invoices.list({
      customer: customers.data[0].id,
      limit: 50,
    })

    if (stripeInvoices.data.length === 0) {
      return NextResponse.json({ success: true, count: 0 })
    }

    //  FIX: Explicitly mapping client name, email, and amount
    const formattedInvoices = stripeInvoices.data.map((inv) => ({
      user_id: user.id,
      stripe_invoice_id: inv.id, 
      amount: inv.amount_due, // This is in cents, we will format it in the UI
      status: inv.status === 'paid' ? 'paid' : 'open',
      due_date: new Date(inv.created * 1000).toISOString(),
      // Save the client info directly on the invoice for easy display
      client_name: inv.customer_name || 'Unknown Client',
      client_email: inv.customer_email || 'No Email',
    }))

    const { error } = await supabase
      .from('invoices')
      .upsert(formattedInvoices, { onConflict: 'stripe_invoice_id' })

    if (error) throw error

    const posthog = getPostHogClient()
    posthog?.capture({
      distinctId: user.id,
      event: 'invoices_synced',
      properties: { invoice_count: formattedInvoices.length, source: 'stripe' },
    })
    await posthog?.flush().catch(() => {})

    return NextResponse.json({ success: true, count: formattedInvoices.length })

  } catch (error: any) {
    console.error(" Sync Error:", error.message)
    return NextResponse.json({ error: error.message })
  }
}