// src/app/welcome/page.tsx
"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { useGSAP } from "@gsap/react"
import gsap from "gsap"
import {
  AlertTriangle, ArrowRight, BadgeCheck, BarChart3, Check, CheckCheck,
  Copy, Infinity as InfinityIcon, Loader2, Mail, Plug,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { track } from "@/lib/analytics"

gsap.registerPlugin(useGSAP)

// Mutable tuple on purpose — framer-motion's Easing type rejects readonly tuples.
const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1]

// The one value you must replace before shipping:
const SUPPORT_EMAIL = "saimalimalikawan786@gmail.com"

type Status = "verifying" | "success" | "error"

const STATUS_META: Record<Status, { label: string; dot: string }> = {
  verifying: { label: "Processing", dot: "bg-muted-foreground/70" },
  success: { label: "License active", dot: "bg-primary" },
  error: { label: "Needs attention", dot: "bg-destructive" },
}

// Beats of the receipt film — three words, one promise.
const BEATS = [
  { word: "Paid", sub: "Your receipt is on its way to your inbox." },
  { word: "Once", sub: "One payment. No subscription, no renewals." },
  { word: "Forever", sub: "Every feature and every future update, included." },
]

const TICKER_ITEMS = ["Lifetime license", "All features", "Every update", "No renewals", "One payment"]

const FEATURES = [
  { icon: Plug, title: "Connect", body: "Pull existing invoices from Stripe, PayPal or WooCommerce — or add them manually." },
  { icon: Mail, title: "Track", body: "Reminder emails for every invoice, with open and click tracking." },
  { icon: CheckCheck, title: "Respond", body: "Client replies are matched to the right invoice automatically." },
  { icon: BarChart3, title: "Decide", body: "Collected vs outstanding, days to pay, aging — one clear view." },
]

// ---------------------------------------------------------------------------
// Ambient primitives — every color is a theme token; no dark: overrides needed.
// ---------------------------------------------------------------------------

function Fade({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion()
  if (reduce) return <div className={className}>{children}</div>
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// Blueprint grid + primary glow + a light beam that slowly sweeps the stage,
// like a receipt passing under a scanner.
function AmbientBackground() {
  const ref = React.useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()

  useGSAP(() => {
    if (reduce || !ref.current) return
    const sweep = ref.current.querySelector("[data-sweep]")
    if (!sweep) return
    gsap.fromTo(sweep, { y: "-30vh" }, { y: "130vh", duration: 9, repeat: -1, repeatDelay: 4, ease: "none" })
  }, { scope: ref })

  return (
    <div ref={ref} aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to right, color-mix(in oklab, var(--foreground) 5%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--foreground) 5%, transparent) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
          maskImage: "radial-gradient(ellipse 80% 65% at 50% 42%, black, transparent)",
          WebkitMaskImage: "radial-gradient(ellipse 80% 65% at 50% 42%, black, transparent)",
        }}
      />
      <div className="absolute left-1/2 top-1/4 h-[420px] w-[min(720px,90vw)] -translate-x-1/2 rounded-full bg-primary/[0.08] blur-[110px]" />
      <div data-sweep className="absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-transparent via-primary/[0.06] to-transparent" />
    </div>
  )
}

// Wordmark: letters land one by one. Pure type, no marks.
function Wordmark() {
  const reduce = useReducedMotion()
  if (reduce) return <p className="text-sm font-semibold">DUELY</p>
  const letters = ["D", "U", "E", "L", "Y"]
  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08 } } }}
      className="flex gap-[0.3em] text-sm font-semibold"
      aria-label="Duely"
    >
      {letters.map((letter) => (
        <motion.span
          key={letter}
          variants={{
            hidden: { opacity: 0, y: 7 },
            show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
          }}
        >
          {letter}
        </motion.span>
      ))}
    </motion.div>
  )
}

function StatusChip({ status }: { status: Status }) {
  const meta = STATUS_META[status]
  const reduce = useReducedMotion()
  const pulse = status !== "error" && !reduce
  return (
    <div className="flex items-center gap-2.5 rounded-full border border-border bg-background/60 px-3.5 py-1.5 backdrop-blur">
      <motion.span
        className={cn("h-1.5 w-1.5 rounded-full", meta.dot)}
        animate={pulse ? { opacity: [1, 0.3, 1] } : undefined}
        transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
      />
      <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-muted-foreground">{meta.label}</span>
    </div>
  )
}

// Finance-ticker marquee. Two identical halves + xPercent -50 = seamless loop.
function Ticker() {
  const ref = React.useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const seq = React.useMemo(() => Array.from({ length: 4 }).flatMap(() => TICKER_ITEMS), [])

  useGSAP(() => {
    if (reduce || !ref.current) return
    const track = ref.current.querySelector<HTMLElement>("[data-track]")
    if (!track) return
    gsap.to(track, { xPercent: -50, duration: 32, repeat: -1, ease: "none" })
  }, { scope: ref })

  return (
    <div ref={ref} aria-hidden className="relative overflow-hidden border-y border-border/60">
      <div data-track className="flex w-max items-center">
        {[0, 1].map((half) => (
          <div key={half} className="flex items-center gap-8 py-2">
            {seq.map((item, i) => (
              <React.Fragment key={`${half}-${i}`}>
                <span className="whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.28em] text-muted-foreground">
                  {item}
                </span>
                <span className="text-[10px] text-muted-foreground/40">·</span>
              </React.Fragment>
            ))}
          </div>
        ))}
      </div>
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          maskImage: "linear-gradient(to right, transparent, black 12%, black 88%, transparent)",
          WebkitMaskImage: "linear-gradient(to right, transparent, black 12%, black 88%, transparent)",
        }}
      />
    </div>
  )
}

function AnimatedDots() {
  const reduce = useReducedMotion()
  if (reduce) return null
  return (
    <span aria-hidden className="ml-1 inline-flex gap-[3px]">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-1 w-1 rounded-full bg-muted-foreground"
          animate={{ opacity: [0.15, 1, 0.15] }}
          transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.18, ease: "easeInOut" }}
        />
      ))}
    </span>
  )
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = React.useState(false)
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // clipboard unavailable — the text is still selectable manually
    }
  }
  return (
    <Button variant="outline" size="sm" onClick={onCopy} className="h-7 shrink-0 gap-1.5 px-2 text-xs">
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copied" : "Copy"}
    </Button>
  )
}

// ---------------------------------------------------------------------------
// Stages
// ---------------------------------------------------------------------------

function VerifyingStage() {
  const reduce = useReducedMotion()
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="my-auto flex w-full flex-col items-center text-center"
    >
      {/* A receipt under the scanner — decorative, honest about waiting */}
      <Fade>
        <div aria-hidden className="relative h-32 w-48 overflow-hidden rounded-lg border border-border bg-card p-4">
          <div className="space-y-3 pt-1">
            <div className="h-2 w-2/5 rounded-sm bg-foreground/80" />
            <div className="h-1.5 w-full rounded-sm bg-muted" />
            <div className="h-1.5 w-4/5 rounded-sm bg-muted" />
            <div className="h-1.5 w-3/5 rounded-sm bg-muted" />
            <div className="mt-4 flex items-center justify-between">
              <div className="h-1.5 w-10 rounded-sm bg-muted" />
              <div className="h-2.5 w-14 rounded-sm bg-primary/70" />
            </div>
          </div>
          {reduce ? null : (
            <motion.div
              className="absolute inset-x-3 h-[2px] rounded-full bg-primary/90"
              animate={{ top: ["10%", "86%", "10%"] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
            />
          )}
        </div>
      </Fade>
      <Fade delay={0.15}>
        <h1 className="mt-8 flex items-center text-lg font-medium tracking-tight">
          Verifying your payment<AnimatedDots />
        </h1>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
          Checking with the payment processor. This normally takes a few seconds — please keep this tab open.
        </p>
      </Fade>
    </motion.div>
  )
}

// The receipt film: one GSAP timeline, three beats, a player bar and a skip.
function FilmSequence({ reference, onComplete, onSkip }: { reference: string; onComplete: () => void; onSkip: () => void }) {
  const scope = React.useRef<HTMLDivElement>(null)
  const tlRef = React.useRef<gsap.core.Timeline | null>(null)

  useGSAP(() => {
    if (!scope.current) return
    const beats = Array.from(scope.current.querySelectorAll<HTMLElement>(".film-beat"))
    if (!beats.length) return

    const tl = gsap.timeline({ defaults: { ease: "power4.out" }, onComplete })
    tlRef.current = tl

    const GAP = 1.15
    beats.forEach((beat, i) => {
      const word = beat.querySelector<HTMLElement>(".film-word")
      const sub = beat.querySelector<HTMLElement>(".film-sub")
      if (!word || !sub) return
      const t = i * GAP
      tl.fromTo(word, { yPercent: 115, scale: 1.05 }, { yPercent: 0, scale: 1, duration: 0.85 }, t)
      tl.fromTo(sub, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: "power2.out" }, t + 0.32)
      if (i < beats.length - 1) {
        tl.to(beat, { autoAlpha: 0, y: -24, duration: 0.42, ease: "power2.in" }, t + GAP - 0.38)
      }
    })

    const kicker = scope.current.querySelector(".film-kicker")
    if (kicker) tl.fromTo(kicker, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 }, 0)

    // Hold the last beat a beat longer, then roll credits.
    tl.to({ t: 0 }, { t: 1, duration: 1.1 })

    const fill = scope.current.querySelector(".film-progress-fill")
    if (fill) tl.fromTo(fill, { scaleX: 0 }, { scaleX: 1, duration: tl.duration(), ease: "none" }, 0)
  }, { scope })

  const skip = () => {
    const tl = tlRef.current
    if (tl) tl.kill()
    onSkip()
  }

  const masked = reference ? reference.slice(-4).toUpperCase() : ""

  return (
    <div ref={scope} className="flex w-full flex-col items-center">
      <p className="film-kicker font-mono text-[11px] uppercase tracking-[0.3em] text-muted-foreground">
        Duely · Receipt{masked ? ` ····${masked}` : ""}
      </p>

      <div className="relative mt-9 flex h-[26svh] max-h-64 min-h-[176px] w-full items-center justify-center">
        {BEATS.map((beat) => (
          <div key={beat.word} className="film-beat absolute inset-0 flex flex-col items-center justify-center text-center">
            <div className="overflow-hidden px-1">
              <span className="film-word block text-[clamp(3.25rem,11vw,7.5rem)] font-semibold leading-none tracking-tighter will-change-transform">
                {beat.word}<span className="text-muted-foreground">.</span>
              </span>
            </div>
            <p className="film-sub mt-5 max-w-[20rem] text-sm leading-relaxed text-muted-foreground sm:text-[0.95rem]">
              {beat.sub}
            </p>
          </div>
        ))}
      </div>

      {/* Player row: progress + skip, like an ad you can dismiss */}
      <div className="mt-10 flex w-full max-w-sm items-center gap-4">
        <div className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-border">
          <div className="film-progress-fill absolute inset-0 rounded-full bg-primary" />
        </div>
        <button
          type="button"
          onClick={skip}
          className="group inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground transition-colors hover:text-foreground"
        >
          Skip
          <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
        </button>
      </div>
    </div>
  )
}

function DetailsStage({ onOpenDashboard, navigating }: { onOpenDashboard: () => void; navigating: boolean }) {
  const router = useRouter()
  const ref = React.useRef<HTMLDivElement>(null)
  const gridRef = React.useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()

  // The cascade: every block of the card lands in sequence.
  useGSAP(() => {
    if (reduce || !ref.current) return
    gsap.fromTo(
      ref.current.querySelectorAll("[data-reveal]"),
      { y: 18, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.08, delay: 0.05, ease: "power3.out", overwrite: "auto" }
    )
  }, { scope: ref })

  useGSAP(() => {
    if (reduce || !gridRef.current) return
    gsap.fromTo(
      gridRef.current.children,
      { y: 14, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.55, stagger: 0.06, delay: 0.35, ease: "power2.out", overwrite: "auto" }
    )
  }, { scope: gridRef })

  const FACTS = [
    { icon: BadgeCheck, label: "License", value: "Lifetime — all features" },
    { icon: Mail, label: "Receipt", value: "Sent to the email on your order" },
    { icon: InfinityIcon, label: "Updates", value: "Included for life" },
  ]

  return (
    <div ref={ref} className="flex w-full flex-col items-center">

      {/* Headline */}
      <div data-reveal className="flex w-full flex-col items-center text-center">
        <motion.div
          initial={reduce ? undefined : { scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground"
        >
          <BadgeCheck className="h-7 w-7" />
        </motion.div>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">Your Duely license is active</h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          Payment confirmed. You have lifetime access to every current and future feature — one payment, no renewals.
        </p>
      </div>

      {/* Order facts — deliberately PII-free */}
      <div data-reveal className="mt-8 w-full overflow-hidden rounded-lg border border-border bg-card text-sm">
        {FACTS.map((fact, i) => {
          const FactIcon = fact.icon
          return (
            <div key={fact.label} className={cn("flex items-center justify-between gap-4 px-4 py-3.5", i < FACTS.length - 1 && "border-b border-border")}>
              <span className="flex items-center gap-2.5 text-muted-foreground">
                <FactIcon className="h-4 w-4 shrink-0" />
                {fact.label}
              </span>
              <span className="text-right font-medium">{fact.value}</span>
            </div>
          )
        })}
      </div>

      {/* Receipt-not-received area */}
      <div data-reveal className="mt-4 w-full rounded-lg border border-dashed border-border bg-background/60 p-4">
        <p className="flex items-center gap-2 text-sm font-medium">
          <Mail className="h-4 w-4 text-muted-foreground" />
          Didn&rsquo;t receive your receipt?
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          Check your spam folder first. If nothing arrives within a few minutes, contact us and we&rsquo;ll confirm your purchase manually.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => router.push("/contact")}>Contact support</Button>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {SUPPORT_EMAIL}
          </a>
        </div>
      </div>

      {/* Included features */}
      <div data-reveal className="mt-8 w-full">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Included in your license</p>
        <div ref={gridRef} className="mt-3 grid gap-3 sm:grid-cols-2">
          {FEATURES.map((f) => {
            const Icon = f.icon
            return (
              <div key={f.title} className="group flex items-start gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-muted-foreground/40">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary transition-transform duration-200 group-hover:-translate-y-0.5">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{f.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{f.body}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* CTA */}
      <div data-reveal className="mt-8 flex w-full flex-col items-center gap-3">
        <Button size="lg" onClick={onOpenDashboard} disabled={navigating} className="group h-12 w-full max-w-xs">
          {navigating ? (
            <><Loader2 className="mr-2 h-4 w-4 motion-safe:animate-spin" /> Opening dashboard…</>
          ) : (
            <>Open your dashboard <ArrowRight className="ml-2 h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" /></>
          )}
        </Button>
        <p className="text-xs text-muted-foreground">
          Questions about your license or receipt?{" "}
          <button
            onClick={() => router.push("/contact")}
            className="font-medium text-foreground underline underline-offset-4 hover:text-muted-foreground"
          >
            Contact us anytime
          </button>
          .
        </p>
      </div>
    </div>
  )
}

function SuccessStage({ reference, onOpenDashboard, navigating }: { reference: string; onOpenDashboard: () => void; navigating: boolean }) {
  const reduce = useReducedMotion()
  const [phase, setPhase] = React.useState<"film" | "details">(reduce ? "details" : "film")
  const finished = React.useRef(false)

  const advance = (how: "completed" | "skipped") => {
    if (finished.current) return
    finished.current = true
    track(`receipt_film_${how}`)
    setPhase("details")
  }

  return (
    <AnimatePresence mode="wait">
      {phase === "film" ? (
        <motion.div key="film" exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.35, ease: "easeInOut" }} className="my-auto w-full">
          <FilmSequence reference={reference} onComplete={() => advance("completed")} onSkip={() => advance("skipped")} />
        </motion.div>
      ) : (
        <motion.div key="details" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.65, ease: EASE }} className="my-auto w-full">
          <DetailsStage onOpenDashboard={onOpenDashboard} navigating={navigating} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function ErrorStage({ message, reference }: { message: string; reference: string }) {
  const router = useRouter()
  const reduce = useReducedMotion()
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="my-auto w-full max-w-md"
    >
      <div className="rounded-xl border border-border bg-card p-6 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="relative">
            {!reduce && (
              <motion.span
                aria-hidden
                className="absolute inset-0 rounded-full border border-destructive/30"
                animate={{ scale: [1, 1.4], opacity: [0.7, 0] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
              />
            )}
            <div className="relative flex h-14 w-14 items-center justify-center rounded-full border border-destructive/30 bg-destructive/10">
              <AlertTriangle className="h-6 w-6 text-destructive" />
            </div>
          </div>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight">We couldn&rsquo;t verify this payment</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{message}</p>
        </div>

        {reference && (
          <div className="mt-6 flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Payment reference</p>
              <p className="mt-0.5 truncate font-mono text-xs text-foreground">{reference}</p>
            </div>
            <CopyButton value={reference} />
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Button className="flex-1" onClick={() => router.push("/contact")}>
            <Mail className="mr-2 h-4 w-4" /> Contact support
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => router.push("/pricing")}>
            Back to pricing
          </Button>
        </div>

        <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">
          If you were charged, don&rsquo;t worry — your payment is safely recorded by the processor.
          Contact us with the reference above and we&rsquo;ll activate your license manually.
        </p>
      </div>
    </motion.div>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function WelcomePage() {
  const router = useRouter()
  const [status, setStatus] = React.useState<Status>("verifying")
  const [errorMessage, setErrorMessage] = React.useState("")
  const [reference, setReference] = React.useState("")
  const [navigating, setNavigating] = React.useState(false)

  // StrictMode fires effects twice in dev — the server must still be idempotent.
  const fired = React.useRef(false)

  React.useEffect(() => {
    if (fired.current) return
    fired.current = true

    const verifyPayment = async () => {
      const params = new URLSearchParams(window.location.search)
      const sessionId = (params.get("session_id") ?? "").trim()
      setReference(sessionId)

      if (!sessionId) {
        setStatus("error")
        setErrorMessage("This link is missing its payment reference. If you completed a purchase, contact support with your order confirmation email.")
        track("purchase_verification_failed", { reason: "missing_reference" })
        return
      }

      // Fast local format check — UX only. The server re-validates everything.
      if (!/^cs_(test|live)_[A-Za-z0-9]{10,}$/.test(sessionId)) {
        setStatus("error")
        setErrorMessage("This payment reference is not valid. Contact support and include the reference shown below.")
        track("purchase_verification_failed", { reason: "invalid_reference" })
        return
      }

      const controller = new AbortController()
      const timeout = window.setTimeout(() => controller.abort(), 20_000)
      try {
        const res = await fetch("/api/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
          signal: controller.signal,
        })
        const data = (await res.json().catch(() => null)) as { error?: string } | null
        if (!res.ok) throw new Error(data?.error || "")
        setStatus("success")
        // Identity is handled globally by LayoutWrapper's auth listener.
        track("purchase_verified")
      } catch (err) {
        const timedOut = (err as Error)?.name === "AbortError"
        setStatus("error")
        setErrorMessage(
          timedOut
            ? "Verification timed out. If you were charged, contact support with the reference below — your payment is not lost."
            : err instanceof Error && err.message
              ? err.message // server keeps these generic — see audit
              : "We couldn't verify this payment. If you were charged, contact support with the reference below."
        )
        track("purchase_verification_failed", { reason: timedOut ? "timeout" : "server" })
      } finally {
        window.clearTimeout(timeout)
      }
    }

    void verifyPayment()
  }, [])

  const goToDashboard = () => {
    setNavigating(true)
    // No manual refreshSession — that was the session-flap culprit.
    // The /duely server layout calls getUser(), which reads fresh metadata
    // server-side and gates on hasDuelyAccess. Server-side gate, not client trust.
    router.push("/duely")
    router.refresh()
  }

  return (
    <div className="relative flex min-h-svh flex-col bg-background text-foreground">
      <AmbientBackground />

      <Fade className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-4 pt-5 sm:px-6">
        <Wordmark />
        <StatusChip status={status} />
      </Fade>

      <div className="relative z-10 mt-5">
        <Ticker />
      </div>

      <main aria-live="polite" className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-12 sm:px-6">
        <AnimatePresence mode="wait">
          {status === "verifying" && <VerifyingStage key="verifying" />}
          {status === "success" && (
            <SuccessStage key="success" reference={reference} onOpenDashboard={goToDashboard} navigating={navigating} />
          )}
          {status === "error" && <ErrorStage key="error" message={errorMessage} reference={reference} />}
        </AnimatePresence>
      </main>

      <Fade delay={0.2} className="relative z-10 pb-5 pt-2 text-center">
        <p className="text-[11px] text-muted-foreground">
          Need help?{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="underline underline-offset-4 hover:text-foreground">
            {SUPPORT_EMAIL}
          </a>
        </p>
      </Fade>
    </div>
  )
}