import Stripe from 'stripe'

export const ACTIVE_STATUSES: Stripe.Subscription.Status[] = [
  'active',
  'trialing',
  'past_due',
]

export async function findActiveSubscriptions(
  stripe: Stripe,
  email: string
): Promise<Stripe.Subscription[]> {
  const customers = await stripe.customers.list({ email, limit: 10 })
  const result: Stripe.Subscription[] = []

  for (const customer of customers.data) {
    const subs = await stripe.subscriptions.list({
      customer: customer.id,
      status: 'all',
      limit: 10,
      // ✅ FIX: Max 4 levels. Changing from 'data.items.data.price.product' to 'data.items.data.price'
      expand: ['data.items.data.price'],
    })
    result.push(...subs.data.filter((s) => ACTIVE_STATUSES.includes(s.status)))
  }

  return result
}

export function getSubscriptionPeriodEnd(
  sub: Stripe.Subscription
): Date | null {
  const top = (sub as any).current_period_end
  if (typeof top === 'number') return new Date(top * 1000)

  const item = sub.items?.data?.[0] as any
  const itemEnd = item?.current_period_end
  if (typeof itemEnd === 'number') return new Date(itemEnd * 1000)

  return null
}

export function getSubscriptionPlanName(sub: Stripe.Subscription): string {
  const price = sub.items?.data?.[0]?.price
  if (!price) return 'Duely subscription'
  if (price.nickname) return price.nickname
  
  const product = price.product
  // If product is an object (because we didn't expand it deeply), get the name.
  if (typeof product === 'object' && product && 'name' in product) {
    return (product as Stripe.Product).name
  }
  // If it's just an ID string, use the fallback
  return 'Duely subscription'
}

export function getSubscriptionAmount(sub: Stripe.Subscription): {
  amount: number
  currency: string
  interval: string
} {
  const price = sub.items?.data?.[0]?.price
  return {
    amount: price?.unit_amount ?? 0,
    currency: price?.currency ?? 'usd',
    interval: price?.recurring?.interval ?? 'month',
  }
}