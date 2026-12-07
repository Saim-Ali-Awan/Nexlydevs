// src/lib/analytics.ts
"use client"

import posthog from "posthog-js"

// ---------------------------------------------------------------------------
// PostHog wrapper — privacy-hardened, no-op by default.
//
// Behaviour:
//  - No NEXT_PUBLIC_POSTHOG_KEY  → every export below is a silent no-op.
//  - Key present                 → pageviews + explicit track() events only.
//
// Privacy posture (deliberate, payment-product rules):
//  - autocapture OFF            → we decide what gets sent, not the library
//  - session recording OFF      → no replay of screens that show invoice data
//  - respect_dnt ON             → DNT users are never tracked
//  - identify(userId) UUID only → never email, never name, never metadata
// ---------------------------------------------------------------------------

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com"

let ready = false

export function initAnalytics() {
  if (typeof window === "undefined") return // SSR safe
  if (!KEY) return // no key → no-op mode, never throw
  if (ready) return // idempotent — StrictMode fires effects twice
  ready = true

  posthog.init(KEY, {
    api_host: HOST,
    autocapture: false,
    capture_pageview: true,
    disable_session_recording: true,
    respect_dnt: true,
    // Advanced GDPR mode: nothing persists on the device at all.
    // Trade-off: funnels across separate visits won't stitch together.
    persistence: "memory",
  })
}

/**
 * Track an event. Safe before init, safe with no key, safe on the server.
 * Props must be primitives — never pass user objects, emails or invoice rows.
 */
export function track(event: string, props?: Record<string, string | number | boolean | null>) {
  if (typeof window === "undefined" || !KEY || !ready) return
  posthog.capture(event, props)
}

/**
 * Identify the current user. UUID only — anything else is rejected on purpose.
 */
export function identifyAnalytics(userId: string) {
  if (typeof window === "undefined" || !KEY || !ready) return
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) return
  posthog.identify(userId)
}

/** Call on sign-out so events don't attach to the wrong person. */
export function resetAnalytics() {
  if (typeof window === "undefined" || !KEY) return
  posthog.reset()
}