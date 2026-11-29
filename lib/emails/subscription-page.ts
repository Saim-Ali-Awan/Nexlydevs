import Stripe from 'stripe'
import {
  getSubscriptionPeriodEnd,
  getSubscriptionProduct,
} from '@/lib/stripe/subscriptions'
import { sendEmail, type SendEmailResult } from './send'
import { formatPrice, subscriptionPurchaseEmail } from './templates'

interface SendSubscriptionPurchaseEmailInput {
  stripe: Stripe
  session: Stripe.Checkout.Session
  subscription: Stripe.Subscription
}

/**
 * Buyer's email — checkout sessions almost always carry it, but fall back to
 * the Stripe customer object just in case.
 *
 * NOTE: in Stripe's types a deleted customer ALSO reports `object: 'customer'`,
 * so the correct discriminator is the `deleted: true` flag, not the object
 * field.
 */
async function resolveCustomerEmail(
  stripe: Stripe,
  session: Stripe.Checkout.Session
): Promise<string | null> {
  const direct = session.customer_details?.email ?? session.customer_email
  if (direct) return direct

  const customer = session.customer
  if (!customer) return null

  if (typeof customer === 'string') {
    const retrieved = await stripe.customers.retrieve(customer)
    if (retrieved.deleted) return null
    return retrieved.email ?? null
  }

  // Already an expanded object
  if (customer.deleted) return null
  return customer.email ?? null
}

/**
 * Sends the "your subscription is active" email after a successful purchase.
 *
 * Called from the Stripe webhook (app/api/account/webhooks/stripe/route.ts),
 * NOT from the browser — a webhook fires even if the user closes the tab
 * right after paying, so nobody ever misses their confirmation email.
 *
 * Reuses the round-3 helpers from lib/stripe/subscriptions.ts, so the
 * 4-level expand limit is respected (product is fetched separately).
 */
export async function sendSubscriptionPurchaseEmail({
  stripe,
  session,
  subscription,
}: SendSubscriptionPurchaseEmailInput): Promise<SendEmailResult> {
  try {
    const to = await resolveCustomerEmail(stripe, session)
    if (!to) {
      return {
        ok: false,
        error: 'No email address found on the checkout session — email not sent.',
      }
    }

    const item = subscription.items.data[0]
    const price = item?.price ?? null
    const product = await getSubscriptionProduct(stripe, subscription)

    const quantity = item?.quantity ?? 1
    const unitAmount = price?.unit_amount ?? null
    const priceLabel =
      unitAmount !== null
        ? formatPrice(
            unitAmount * quantity,
            price?.currency ?? session.currency ?? 'usd'
          )
        : null

    const trialEnd = subscription.trial_end
      ? new Date(subscription.trial_end * 1000)
      : null

    const { subject, html, text } = subscriptionPurchaseEmail({
      customerName: session.customer_details?.name ?? null,
      planName: product?.name ?? null,
      priceLabel,
      interval: price?.recurring?.interval ?? null,
      renewalDate: getSubscriptionPeriodEnd(subscription),
      isTrial: subscription.status === 'trialing',
      trialEnd,
    })

    return await sendEmail({ to, subject, html, text })
  } catch (err) {
    // Never let email problems break the webhook
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}