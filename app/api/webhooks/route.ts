import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createClient } from '@/lib/supabase/server'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

export async function POST(req: Request) {
  const body = await req.text()
  const signature = (await headers()).get('stripe-signature')!

  let event: Stripe.Event

  try {
    // Verify the request actually came from Stripe
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    )
  } catch (err: any) {
    return NextResponse.json({ error: `Webhook Error: ${err.message}` }, { status: 400 })
  }

  const supabase = await createClient()

  // Handle the event
  switch (event.type) {
    case 'invoice.paid':
      const invoicePaid = event.data.object as Stripe.Invoice
      
      // Update the invoice in Supabase to show it's paid!
      await supabase
        .from('invoices')
        .update({ status: 'paid' })
        .eq('stripe_invoice_id', invoicePaid.id)
        
      console.log(`💰 [Webhook] Invoice ${invoicePaid.id} marked as PAID`)
      break;
      
    case 'invoice.payment_failed':
      const invoiceFailed = event.data.object as Stripe.Invoice
      
      await supabase
        .from('invoices')
        .update({ status: 'failed' })
        .eq('stripe_invoice_id', invoiceFailed.id)
        
      console.log(`❌ [Webhook] Invoice ${invoiceFailed.id} payment FAILED`)
      break;
  }

  return NextResponse.json({ received: true })
}