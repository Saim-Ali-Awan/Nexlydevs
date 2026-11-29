import Stripe from 'stripe'

/**
 * Subscription statuses that still count as an active subscription.
 * (Trim this list to just 'active' / 'trialing' if you want stricter
 * behaviour for past-due subscriptions.)
 */
const ACTIVE_STATUSES: Stripe.Subscription.Status[] = [
  'active',
  'trialing',
  'past_due',
  'unpaid',
]

/**
 * Find every non-canceled Stripe subscription that belongs to the customer
 * with the given email address.
 *
 * IMPORTANT: Stripe only allows expanding up to 4 levels of a property.
 * The previous expand path `data.items.data.price.product` was 5 levels and
 * made the Stripe API reject the request with:
 *   "[req_...] You cannot expand more than 4 levels of a property.
 *    Property: data.items.data.price.product"
 * So we expand `data.items.data.price` (4 levels — the maximum) and stop
 * there. The product stays as an ID string; use getSubscriptionProduct()
 * below if you need the full product object.
 */
export async function findActiveSubscriptions(
  stripe: Stripe,
  email: string
): Promise<Stripe.Subscription[]> {
  // 1. Find the Stripe customer(s) for this email
  const customers = await stripe.customers.list({
    email,
    limit: 100,
  })

  if (customers.data.length === 0) return []

  // 2. Collect active subscriptions for every matching customer
  const lists = await Promise.all(
    customers.data.map((customer) =>
      stripe.subscriptions.list({
        customer: customer.id,
        status: 'all',
        expand: ['data.items.data.price'], // 4 levels — do NOT add ".product"
        limit: 100,
      })
    )
  )

  return lists
    .flatMap((list) => list.data)
    .filter((sub) => ACTIVE_STATUSES.includes(sub.status))
}

/**
 * End of the current billing period as a Date, or null.
 * Works with both current Stripe types (period lives on the subscription
 * item) and legacy subscriptions (period on the subscription itself).
 */
export function getSubscriptionPeriodEnd(
  subscription: Stripe.Subscription
): Date | null {
  const items = subscription.items.data as (Stripe.SubscriptionItem & {
    current_period_end?: number | null
  })[]

  const item = items[0]
  if (item && typeof item.current_period_end === 'number') {
    return new Date(item.current_period_end * 1000)
  }

  const legacy = (subscription as Stripe.Subscription & {
    current_period_end?: number | null
  }).current_period_end

  return typeof legacy === 'number' ? new Date(legacy * 1000) : null
}

/**
 * Full product object for a subscription's first item, fetched safely.
 * Use this INSTEAD of expanding `data.items.data.price.product`, e.g. to
 * show the plan name in the UI:
 *   const product = await getSubscriptionProduct(stripe, sub)
 *   const planName = product?.name
 */
export async function getSubscriptionProduct(
  stripe: Stripe,
  subscription: Stripe.Subscription
): Promise<Stripe.Product | null> {
  const price = subscription.items.data[0]?.price
  const product = price?.product

  if (!product) return null

  // Without the deep expand, `product` is just the product ID string
  if (typeof product === 'string') {
    try {
      return await stripe.products.retrieve(product)
    } catch {
      return null
    }
  }

  // Already an expanded product object
  return 'deleted' in product ? null : (product as Stripe.Product)
}