"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import posthog from "posthog-js"
import type { Session } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/client"
import { Navbar } from "@/components/sections/navbar"
import { Footer } from "@/components/sections/footer"

export function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  // Keep PostHog identity in sync with the Supabase session (password + OAuth login,
  // already-logged-in page loads, and logout). Mounted on every page, unlike the Navbar.
  React.useEffect(() => {
    const supabase = createClient()
    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event: string, session: Session | null) => {
        if (event === "SIGNED_OUT") {
          posthog.reset()
          return
        }
        const user = session?.user
        if (!user?.id) return
        // Identify once per user: skip if this id is already the current distinct id
        // (SIGNED_IN also fires on tab refocus / token refresh).
        if (posthog.get_distinct_id() === user.id) return
        const meta = user.user_metadata ?? {}
        const name =
          meta.full_name ||
          meta.name ||
          [meta.first_name, meta.last_name].filter(Boolean).join(" ") ||
          undefined
        posthog.identify(user.id, {
          email: user.email,
          name,
          has_duely_access: meta.hasDuelyAccess === true,
        })
      }
    )
    return () => authListener.subscription.unsubscribe()
  }, [])
  
  // Hide the marketing Navbar and Footer on the dashboard & welcome pages
  const isAppPage = pathname.startsWith("/duely") || pathname.startsWith("/welcome")

  return (
    <>
      {!isAppPage && <Navbar />}
      <div className="flex-1">{children}</div>
      {!isAppPage && <Footer />}
    </>
  )
}