"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useGSAP } from "@gsap/react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { motion, useReducedMotion } from "framer-motion"
import { ArrowUpRight, ArrowDown, Check, Loader2 } from "lucide-react"
import { toast } from "@/components/ui/toast"
import { Navbar } from "@/components/sections/navbar"
import { createClient } from "@/lib/supabase/client"
import { Checkbox } from "@/components/ui/checkbox"
import posthog from "posthog-js"

gsap.registerPlugin(ScrollTrigger)

const STRIPE_ONE_TIME_PRICE_ID = "price_1UjIUIKHLis58Vf7mS3lKgg8" 

const PLANS = [
  {
    number: "01",
    name: "Duely Pro",
    tagline: "Lifetime access. One price. Everything included.",
    price: 39,
    featured: true,
    features: [
      "Lifetime Access & Free Updates",
      "Stripe, PayPal & WooCommerce Sync",
      "Manual Invoices for Non-Stripe Clients",
      "Automated Reminder Emails & Follow-ups",
      "Open & Click Tracking",
      "AI-Powered Reply Matching",
      "WooCommerce & WPML Compatible",
      "Divi & Elementor Support",
      "White-Label Client Portal",
      "Priority Support",
    ],
  },
]

const COMPARE = [
  { group: "Connect", rows: [{ label: "Payment Integrations", values: ["Unlimited"] }, { label: "Reads existing invoices", values: [true] }, { label: "Real-time payment sync", values: [true] }, { label: "Zero data re-entry", values: [true] }] },
  { group: "Track", rows: [{ label: "Smart reminders", values: [true] }, { label: "Custom email templates", values: [true] }, { label: "Open & click tracking", values: [true] }, { label: "Client history", values: ["Unlimited"] }] },
  { group: "Respond", rows: [{ label: "AI reply matching", values: [true] }, { label: "Automated follow-ups", values: [true] }, { label: "Instant notification alerts", values: [true] }] },
  { group: "Decide", rows: [{ label: "Outstanding balance dashboard", values: [true] }, { label: "Cash flow forecasting", values: [true] }, { label: "Custom analytics & metrics", values: [true] }, { label: "White-label branding", values: [true] }] },
  { group: "Support", rows: [{ label: "Standard email support", values: [true] }, { label: "Onboarding assistance", values: [true] }, { label: "Priority support", values: [true] }] },
]

const FAQS = [
  { q: "Is this a subscription?", a: "No. You pay $39 exactly once. There are no monthly or annual fees, ever. Your license is yours for life." },
  { q: "Do I get future updates?", a: "Yes. Your one-time purchase includes free lifetime updates. Every new feature, compatibility fix, and security patch is included." },
  { q: "Does this require a WordPress plugin?", a: "Yes. Duely is delivered as a WordPress plugin. It seamlessly integrates with your existing WordPress setup and requires no coding knowledge." },
  { q: "Can I use this on client sites?", a: "Yes. Your license allows you to use the plugin on your own sites, as well as on client sites that you manage." },
  { q: "Is my client and payment data safe?", a: "Duely reads invoices through the official Stripe, PayPal and WooCommerce APIs and never sees or stores card numbers. Each account's data is isolated, and your data stays yours." },
]

const MARQUEE_ITEMS = ["duely pro", "lifetime access", "$39 one-time", "free updates", "no migration", "no per-invoice fees", "automated reminders", "ai replies", "get paid", "on time"]

export default function PricingPage() {
  const [loaderDone, setLoaderDone] = React.useState(false)
  const [isCheckingOut, setIsCheckingOut] = React.useState(false)
  const [agreedToTerms, setAgreedToTerms] = React.useState(false)

  const router = useRouter()
  const supabase = React.useMemo(() => createClient(), [])

  React.useEffect(() => {
    if (!document.documentElement.classList.contains("is-loading")) {
      setLoaderDone(true)
      return
    }
    const handler = () => setLoaderDone(true)
    window.addEventListener("nexly:loader-exit", handler)
    return () => window.removeEventListener("nexly:loader-exit", handler)
  }, [])

  React.useEffect(() => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined
    if (nav?.type === "reload") {
      window.scrollTo(0, 0)
      if (window.location.hash) history.replaceState(null, "", window.location.pathname + window.location.search)
    }
  }, [])

  const handleSubscribe = async () => {
    if (!agreedToTerms) {
      toast.add({ type: 'error', title: 'Agreement Required', description: 'Please agree to the Terms of Service and Privacy Policy.' })
      return
    }

    setIsCheckingOut(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        setIsCheckingOut(false)
        router.push('/signup?next=/pricing')
        return
      }

      // Stop them from double-buying.
      if (user.user_metadata?.hasDuelyAccess === true) {
        setIsCheckingOut(false)
        toast.add({ 
          type: 'info', 
          title: 'Already Subscribed', 
          description: 'You already have lifetime access to Duely. Redirecting...' 
        })
        router.push('/duely')
        return 
      }

      // The server re-validates the price against its own constant, so a
      // tampered priceId from the client is rejected there.
      const response = await fetch('/api/stripe/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ priceId: STRIPE_ONE_TIME_PRICE_ID, mode: 'payment' }), 
      })

      const data = await response.json()

      if (data.url) {
        posthog.capture('checkout_started', { product: 'duely_pro', price_usd: 39 })
        window.location.href = data.url
      } else {
        throw new Error(data.error || 'Failed to create checkout session')
      }
    } catch (error: any) {
      toast.add({ type: 'error', title: 'Checkout Error', description: error.message })
      setIsCheckingOut(false)
    }
  }

  return (
    <>
      <Navbar />
      <main id="main" className="relative pt-20 sm:pt-24">
        <Ambient />
        <MouseFollower />
        <PricingHero loaderDone={loaderDone} />
        <Plans onSubscribe={handleSubscribe} isCheckingOut={isCheckingOut} agreedToTerms={agreedToTerms} setAgreedToTerms={setAgreedToTerms} />
        <Marquee />
        <CompareTable />
        <Faq />
        <ContactCta onSubscribe={handleSubscribe} agreedToTerms={agreedToTerms} setAgreedToTerms={setAgreedToTerms} />
      </main>
    </>
  )
}

function Ambient() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <style>{`
        @keyframes nx-float-a { 0%,100%{transform:translate3d(-6%,-4%,0) scale(1)} 50%{transform:translate3d(6%,6%,0) scale(1.08)} }
        @keyframes nx-float-b { 0%,100%{transform:translate3d(4%,6%,0) scale(1)} 50%{transform:translate3d(-6%,-4%,0) scale(1.06)} }
      `}</style>
      <div className="absolute top-0 left-1/2 h-[80vh] w-[120vw] -translate-x-1/2 opacity-100 dark:opacity-40" style={{ background: "radial-gradient(50% 60% at 50% 0%, color-mix(in oklch, var(--primary) 12%, transparent) 0%, transparent 70%)", animation: "nx-float-a 22s ease-in-out infinite" }} />
      <div className="absolute bottom-0 left-1/2 h-[60vh] w-[100vw] -translate-x-1/2 opacity-100 dark:opacity-30" style={{ background: "radial-gradient(50% 60% at 50% 100%, color-mix(in oklch, var(--primary) 9%, transparent) 0%, transparent 70%)", animation: "nx-float-b 26s ease-in-out infinite" }} />
    </div>
  )
}

function MouseFollower() {
  const ref = React.useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  useGSAP(() => {
    if (reduce || !ref.current) return
    const xTo = gsap.quickTo(ref.current, "x", { duration: 1.2, ease: "power3.out" })
    const yTo = gsap.quickTo(ref.current, "y", { duration: 1.2, ease: "power3.out" })
    const onMove = (e: MouseEvent) => { xTo(e.clientX - 220); yTo(e.clientY - 220) }
    window.addEventListener("mousemove", onMove)
    return () => window.removeEventListener("mousemove", onMove)
  }, [reduce])
  return <div ref={ref} aria-hidden className="pointer-events-none fixed top-0 left-0 z-0 h-[440px] w-[440px] opacity-[0.20] dark:opacity-[0.12]" style={{ background: "radial-gradient(circle, color-mix(in oklch, var(--primary) 60%, transparent) 0%, transparent 60%)", filter: "blur(70px)" }} />
}

function SplitWords({ text, className = "", as: Tag = "span", stagger = 0.07, duration = 1.1, play, reverse = true }: any) {
  const ref = React.useRef<HTMLElement>(null)
  useGSAP(() => {
    const words = ref.current?.querySelectorAll<HTMLElement>(".split-word")
    if (!words?.length) return
    if (play === undefined) {
      gsap.fromTo(words, { yPercent: 110 }, { yPercent: 0, duration, stagger, ease: "power4.out", scrollTrigger: { trigger: ref.current, start: "top 88%", toggleActions: reverse ? "play none none reverse" : "play none none none" } })
      return
    }
    if (play === false) { gsap.set(words, { yPercent: 110 }); return }
    gsap.set(words, { yPercent: 110 })
    gsap.to(words, { yPercent: 0, duration, stagger, ease: "power4.out" })
  }, { scope: ref, dependencies: [play], revertOnUpdate: false })

  return (
    <Tag ref={ref as never} className={`inline-flex flex-wrap ${className}`}>
      {text.split(" ").map((word: string, i: number) => (
        <span key={i} className="mr-[0.25em] inline-block overflow-hidden pb-[0.05em] align-bottom">
          <span className="split-word inline-block">{word}</span>
        </span>
      ))}
    </Tag>
  )
}

function SplitChars({ text, className = "", stagger = 0.02, play }: any) {
  const ref = React.useRef<HTMLSpanElement>(null)
  useGSAP(() => {
    const chars = ref.current?.querySelectorAll<HTMLElement>(".split-char")
    if (!chars?.length) return
    if (play === false) { gsap.set(chars, { yPercent: 110 }); return }
    gsap.set(chars, { yPercent: 110 })
    gsap.to(chars, { yPercent: 0, duration: 0.8, stagger, ease: "power4.out" })
  }, { scope: ref, dependencies: [play], revertOnUpdate: false })
  
  return (
    <span ref={ref} className={className}>
      {text.split("").map((ch: string, i: number) => (
        <span key={i} className="inline-block overflow-hidden align-bottom">
          <span className="split-char inline-block">{ch === " " ? "\u00A0" : ch}</span>
        </span>
      ))}
    </span>
  )
}

function SectionLabel({ index, trailing, children }: any) {
  const ref = React.useRef<HTMLDivElement>(null)
  useGSAP(() => {
    if (!ref.current) return
    gsap.from(ref.current, { opacity: 0, y: 8, duration: 0.8, ease: "power2.out", scrollTrigger: { trigger: ref.current, start: "top 92%", toggleActions: "play none none reverse" } })
  }, { scope: ref })
  return (
    <div ref={ref} className="flex items-center justify-between gap-4 font-mono text-[11px] tracking-[0.25em] text-muted-foreground uppercase">
      <div><span>{index}</span><span className="mx-2 opacity-60">/</span><span>{children}</span></div>
      {trailing && <span className="opacity-60">{trailing}</span>}
    </div>
  )
}

function PricingHero({ loaderDone }: { loaderDone: boolean }) {
  const ref = React.useRef<HTMLElement>(null)

  useGSAP(() => {
    gsap.set(".hero-sub", { opacity: 0, y: 24 })
    gsap.set(".hero-live", { opacity: 0, y: 12 })
    gsap.set(".hero-scroll", { opacity: 0, y: 12 })
  }, { scope: ref })

  useGSAP(() => {
    if (!loaderDone) return
    const tl = gsap.timeline({ defaults: { ease: "power4.out" } })
    tl.to(".hero-sub", { opacity: 1, y: 0, duration: 0.9 }, 0.1)
    tl.to(".hero-live", { opacity: 1, y: 0, duration: 0.6 }, 0.55)
    tl.to(".hero-scroll", { opacity: 1, y: 0, duration: 0.6 }, 0.7)
  }, { scope: ref, dependencies: [loaderDone] })

  return (
    <section ref={ref} className="relative mx-auto max-w-[1600px] px-6 pt-24 pb-32 sm:px-10 sm:pt-32 sm:pb-40 lg:px-14">
      <p className="font-mono text-[11px] tracking-[0.25em] text-muted-foreground uppercase">
        <SplitChars text="Duely Pro pricing" play={loaderDone} stagger={0.02} />
      </p>
      <h1 className="mt-10 max-w-[16ch] text-[clamp(3.5rem,9vw,8.5rem)] leading-[0.88] font-normal tracking-tighter">
        <SplitWords as="span" text="One plugin. One price." stagger={0.08} play={loaderDone} className="block" />
      </h1>
      <p className="hero-sub mt-16 max-w-xl text-lg leading-relaxed sm:text-xl">
        Get lifetime access to Duely Pro for a single payment of $39. Includes all future updates, premium features, and zero per-invoice fees. No subscriptions, ever.
      </p>
      <div className="hero-live mt-12 flex items-center gap-2.5">
        <span className="inline-flex h-2 w-2 rounded-full bg-foreground" />
        <span className="font-mono text-[11px] tracking-[0.25em] text-muted-foreground uppercase">Prices in USD · one-time payment</span>
      </div>
      <div className="hero-scroll mt-16 flex items-center gap-3">
        <span className="font-mono text-[10px] tracking-[0.25em] text-muted-foreground uppercase">Scroll</span>
        <div className="relative h-8 w-[1px] overflow-hidden bg-border">
          <motion.div animate={{ y: ["-100%", "100%"] }} transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }} className="absolute inset-x-0 h-4 bg-foreground" />
        </div>
        <ArrowDown className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
      </div>
    </section>
  )
}

function Plans({ onSubscribe, isCheckingOut, agreedToTerms, setAgreedToTerms }: any) {
  const ref = React.useRef<HTMLElement>(null)
  useGSAP(() => {
    gsap.from(".plan-card", { opacity: 0, y: 60, rotateX: -10, filter: "blur(10px)", transformOrigin: "center top", duration: 1.1, stagger: 0.12, ease: "power3.out", scrollTrigger: { trigger: ref.current, start: "top 78%", toggleActions: "play none none reverse" } })
  }, { scope: ref })

  return (
    <section ref={ref} id="plans" className="mx-auto max-w-[1600px] scroll-mt-20 px-6 pb-40 sm:px-10 sm:pb-56 lg:px-14">
      <div className="mx-auto max-w-3xl">
        {PLANS.map((p) => (
          <PlanCard key={p.name} plan={p} onSubscribe={onSubscribe} isCheckingOut={isCheckingOut} agreedToTerms={agreedToTerms} setAgreedToTerms={setAgreedToTerms} />
        ))}
      </div>
      <p className="mt-10 text-center font-mono text-[11px] tracking-[0.25em] text-muted-foreground uppercase">Lifetime access · free updates · no per-invoice fees</p>
    </section>
  )
}

function PlanCard({ plan: p, onSubscribe, isCheckingOut, agreedToTerms, setAgreedToTerms }: any) {
  const tone = p.featured ? "text-background/70" : "text-muted-foreground"
  const labelTone = p.featured ? "text-background/90" : "text-foreground/80"
  const linkTone = p.featured ? "text-background hover:text-white" : "text-foreground hover:text-foreground/80"

  return (
    <article className={`plan-card relative flex flex-col rounded-2xl border p-8 sm:p-10 ${p.featured ? "border-foreground bg-foreground text-background shadow-[0_25px_60px_-30px_rgba(0,0,0,0.35)] dark:shadow-[0_30px_80px_-25px_rgba(0,0,0,0.7)]" : "border-border bg-card"}`}>
      <div className={`flex items-center justify-between font-mono text-[11px] tracking-[0.25em] uppercase ${tone}`}>
        <span>{p.number}</span>
        {p.featured && <span className="rounded-full border border-background/25 px-3 py-1 text-[10px] tracking-[0.2em]">Lifetime Access</span>}
      </div>
      <h3 className="mt-6 text-3xl font-medium tracking-tight">{p.name}</h3>
      <p className={`mt-3 text-sm leading-relaxed ${tone}`}>{p.tagline}</p>
      <div className="mt-8 flex items-end gap-2">
        <span className="text-[clamp(3.25rem,4.5vw,4.25rem)] leading-none font-normal tracking-tighter tabular-nums">${p.price}</span>
        <span className={`pb-1 font-mono text-[11px] ${tone}`}>/ one-time</span>
      </div>
      <p className={`mt-2 font-mono text-[10px] tracking-wider ${tone}`}>billed once · lifetime updates</p>
      
      <ul className={`mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3 ${tone}`}>
        {p.features.map((f: string) => (
          <li key={f} className="flex items-center gap-2.5 font-mono text-xs"><span className="h-1 w-1 rounded-full bg-current opacity-60" />{f}</li>
        ))}
      </ul>

      <div className="mt-auto flex flex-col gap-6 pt-10">
        <div className="flex items-start gap-3">
          <Checkbox id={`terms-${p.name}`} checked={agreedToTerms} onCheckedChange={(checked) => setAgreedToTerms(checked === true)} className={`mt-0.5 h-4 w-4 shrink-0 rounded-sm border ${p.featured ? "border-background/40 data-[state=checked]:bg-background data-[state=checked]:text-foreground" : ""}`} />
          <label htmlFor={`terms-${p.name}`} className={`text-sm leading-snug cursor-pointer select-none ${labelTone}`}>
            I agree to the{" "}<Link href="/terms" target="_blank" onClick={(e) => e.stopPropagation()} className={`underline underline-offset-4 transition-colors ${linkTone}`}>Terms of Service</Link> and{" "}<Link href="/privacy" target="_blank" onClick={(e) => e.stopPropagation()} className={`underline underline-offset-4 transition-colors ${linkTone}`}>Privacy Policy</Link>.
          </label>
        </div>
        <button onClick={onSubscribe} disabled={!agreedToTerms || isCheckingOut} className={`group inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-8 text-sm font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed ${p.featured ? "bg-background text-foreground hover:bg-background/90" : "border border-border hover:bg-foreground/5"}`}>
          {isCheckingOut ? <><Loader2 className="h-4 w-4 animate-spin" /> Redirecting...</> : <>Get {p.name} <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></>}
        </button>
      </div>
    </article>
  )
}

function Marquee() {
  const ref = React.useRef<HTMLDivElement>(null)
  useGSAP(() => {
    const track = ref.current?.querySelector<HTMLDivElement>(".nx-marquee-track")
    if (!track) return
    const tl = gsap.to(track, { xPercent: -50, duration: 32, ease: "none", repeat: -1 })
    ScrollTrigger.create({ trigger: document.body, start: "top top", end: "max", onUpdate: (self) => {
      const v = Math.min(Math.abs(self.getVelocity()) / 400, 5)
      tl.timeScale(1 + v)
      gsap.to(tl, { timeScale: 1, duration: 1.2, ease: "power2.out", overwrite: true })
    }})
  }, { scope: ref })
  return (
    <div ref={ref} className="relative overflow-hidden border-y border-foreground bg-foreground py-6" aria-hidden>
      <div className="nx-marquee-track flex w-[200%] will-change-transform">
        {[0, 1].map((group) => (
          <div key={group} className="flex shrink-0 items-center">
            {MARQUEE_ITEMS.map((t, i) => (
              <span key={`${group}-${i}`} className="inline-flex items-center px-6 text-3xl font-normal tracking-tight whitespace-nowrap text-background sm:text-4xl">{t}<span className="ml-6 inline-block h-1 w-1 rounded-full bg-background/40" /></span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function CompareTable() {
  const ref = React.useRef<HTMLElement>(null)
  useGSAP(() => {
    gsap.from(".compare-head", { opacity: 0, y: 24, duration: 0.8, ease: "power2.out", scrollTrigger: { trigger: ref.current, start: "top 80%", toggleActions: "play none none reverse" } })
    gsap.from(".compare-group", { opacity: 0, y: 20, duration: 0.7, stagger: 0.08, ease: "power2.out", scrollTrigger: { trigger: ref.current, start: "top 70%", toggleActions: "play none none reverse" } })
  }, { scope: ref })

  return (
    <section ref={ref} id="compare" className="mx-auto max-w-[1600px] scroll-mt-20 px-6 py-40 sm:px-10 sm:py-56 lg:px-14">
      <div className="compare-head mb-16">
        <SectionLabel index="00" trailing="05 groups">Compare</SectionLabel>
        <h2 className="mt-10 text-[clamp(3rem,7vw,6rem)] leading-[0.92] font-normal tracking-tighter"><SplitWords text="What's inside." stagger={0.08} /></h2>
        <p className="mt-8 max-w-2xl text-lg leading-relaxed text-muted-foreground">Everything you need to connect, track, respond, and decide. All included in the single lifetime plan.</p>
      </div>
      <div className="overflow-x-auto [scrollbar-width:thin]">
        <table className="w-full min-w-[400px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border">
              <th className="w-[70%] py-4 pr-6 font-mono text-[11px] tracking-[0.25em] text-muted-foreground uppercase">Feature</th>
              <th className="py-4 px-4 text-center bg-muted/40 w-[30%]">
                <span className="block text-sm font-medium tracking-tight">Duely Pro</span>
                <span className="mt-1 block font-mono text-[10px] text-muted-foreground tabular-nums">$39 / lifetime</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {COMPARE.map((group) => (
              <React.Fragment key={group.group}>
                <tr className="compare-group"><th colSpan={2} className="pt-12 pb-3 text-left font-mono text-[11px] tracking-[0.25em] text-muted-foreground uppercase">{group.group}</th></tr>
                {group.rows.map((row) => (
                  <tr key={row.label} className="border-t border-border">
                    <td className="py-4 pr-6 text-sm font-medium">{row.label}</td>
                    {row.values.map((v, i) => (
                      <td key={i} className={`py-4 px-4 text-center bg-muted/40`}>
                        {v === true ? <Check className="mx-auto h-4 w-4" strokeWidth={2} /> : <span className="font-mono text-xs tabular-nums">{v}</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Faq() {
  const ref = React.useRef<HTMLElement>(null)
  useGSAP(() => {
    gsap.from(".faq-row", { opacity: 0, x: -40, filter: "blur(6px)", duration: 0.9, stagger: 0.12, ease: "power3.out", scrollTrigger: { trigger: ref.current, start: "top 75%", toggleActions: "play none none reverse" } })
  }, { scope: ref })

  return (
    <section ref={ref} id="faq" className="mx-auto max-w-[1600px] scroll-mt-20 px-6 py-40 sm:px-10 sm:py-56 lg:px-14">
      <div className="grid gap-20 lg:grid-cols-[1fr_2fr] lg:gap-28">
        <div>
          <SectionLabel index="01" trailing="05 answers">FAQ</SectionLabel>
          <h2 className="mt-10 text-[clamp(3rem,7vw,6rem)] leading-[0.92] font-normal tracking-tighter"><SplitWords text="Before you buy." stagger={0.08} /></h2>
        </div>
        <div className="space-y-14">
          {FAQS.map((f, i) => (
            <div key={f.q} className="faq-row grid gap-6 sm:grid-cols-[4rem_1fr]">
              <div className="font-mono text-[11px] tracking-[0.25em] text-muted-foreground uppercase">{String(i + 1).padStart(2, "0")}</div>
              <div>
                <h3 className="text-xl font-medium tracking-tight">{f.q}</h3>
                <p className="mt-3 max-w-xl text-base leading-relaxed text-muted-foreground">{f.a}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function ContactCta({ onSubscribe, agreedToTerms, setAgreedToTerms }: any) {
  const ref = React.useRef<HTMLElement>(null)
  useGSAP(() => {
    gsap.from(".cta-line", { yPercent: 110, duration: 1.15, stagger: 0.1, ease: "power4.out", scrollTrigger: { trigger: ref.current, start: "top 80%", toggleActions: "play none none reverse" } })
    gsap.from(".cta-actions", { opacity: 0, y: 20, duration: 0.9, ease: "power2.out", scrollTrigger: { trigger: ref.current, start: "top 60%", toggleActions: "play none none reverse" } })
  }, { scope: ref })

  return (
    <section ref={ref} id="start" className="relative mx-auto max-w-[1600px] scroll-mt-20 px-6 py-40 sm:px-10 sm:py-56 lg:px-14">
      <SectionLabel index="02" trailing="Start today">Get Duely</SectionLabel>
      <h2 className="mt-10 max-w-6xl text-[clamp(3rem,8vw,8rem)] leading-[0.9] font-normal tracking-tighter">
        <span className="block overflow-hidden"><span className="cta-line block">Stop chasing.</span></span>
        <span className="block overflow-hidden"><span className="cta-line block">Start collecting.</span></span>
      </h2>
      <p className="mt-16 max-w-md text-base leading-relaxed text-muted-foreground">One payment of $39 for lifetime access, including all future updates. If Duely pays for itself, it stays. If not, you cancel. Either way, you keep the dashboard.</p>
      
      <div className="cta-actions mt-16 flex flex-col items-start gap-6">
        <div className="flex items-start gap-3">
          <Checkbox id="terms-cta" checked={agreedToTerms} onCheckedChange={(checked) => setAgreedToTerms(checked === true)} className="mt-0.5 h-4 w-4 shrink-0 rounded-sm border" />
          <label htmlFor="terms-cta" className="text-sm text-muted-foreground leading-snug cursor-pointer select-none">
            I agree to the{" "}<Link href="/terms" target="_blank" onClick={(e) => e.stopPropagation()} className="underline underline-offset-4 hover:text-foreground transition-colors">Terms of Service</Link> and{" "}<Link href="/privacy" target="_blank" onClick={(e) => e.stopPropagation()} className="underline underline-offset-4 hover:text-foreground transition-colors">Privacy Policy</Link>.
          </label>
        </div>
        <button onClick={onSubscribe} disabled={!agreedToTerms} className="group inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-medium bg-foreground text-background transition-all disabled:opacity-50 disabled:cursor-not-allowed">
          Get Lifetime Access for $39 <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </button>
      </div>
    </section>
  )
}