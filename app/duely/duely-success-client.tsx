'use client'

import * as React from 'react'
import Link from 'next/link'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowUpRight,
  Check,
  Receipt,
  CalendarClock,
  Rocket,
  Sparkles,
  Plug,
  Mail,
  CheckCircle2,
  BarChart3,
} from 'lucide-react'

gsap.registerPlugin(ScrollTrigger)

/* ---------------- Data ---------------- */

const TRUST = [
  { k: 'Solo-built, end to end', v: 'One developer owns every line. No handoffs, no lost context, no layers between you and the person building it.' },
  { k: 'Replies within a day', v: 'Real answers from the person writing the code. No bots, no sales funnels, no ticket queues.' },
  { k: 'Your code stays yours', v: 'Documented, deployable, handed over. You are never locked in. If we part ways, the work keeps running without me.' },
  { k: 'Shipped when it is ready', v: 'Honest timelines, no theatre. You always know where the build stands and what ships next.' },
]

const NEXT_STEPS = [
  { n: '01', icon: Receipt, title: 'Receipt in your inbox', body: 'Stripe sends the receipt within minutes. If you do not see it, check spam, then reply to any email from us.' },
  { n: '02', icon: CalendarClock, title: 'Onboarding call within 48 hours', body: 'We email you a 30-minute slot to walk through your payment system and set up Duely for your business.' },
  { n: '03', icon: Rocket, title: 'Early access when the build is stable', body: 'You get the first working version before public launch. Your feedback shapes what ships in v1.' },
]

const CAPABILITIES = [
  { icon: Plug, title: 'Connect', body: 'Reads your existing invoices and payments. No migration, no new ledger to maintain.' },
  { icon: Mail, title: 'Track', body: 'Every reminder email logged. You see who opened it, who ignored it, and who never received it.' },
  { icon: CheckCircle2, title: 'Respond', body: 'Client replies are matched back to the invoice automatically. No more chasing.' },
  { icon: BarChart3, title: 'Decide', body: 'One dashboard with every metric the head of payments needs to make a decision.' },
]

/* ---------------- Primitives ---------------- */

function SplitWords({ text, className = '', as: Tag = 'span', stagger = 0.07, duration = 1.1, play }: {
  text: string; className?: string; as?: 'span' | 'h1' | 'h2' | 'h3'; stagger?: number; duration?: number; play?: boolean
}) {
  const ref = React.useRef<HTMLElement>(null)
  useGSAP(() => {
    const words = ref.current?.querySelectorAll<HTMLElement>('.split-word')
    if (!words?.length) return
    if (play === undefined) {
      gsap.fromTo(words, { yPercent: 110 }, { yPercent: 0, duration, stagger, ease: 'power4.out',
        scrollTrigger: { trigger: ref.current, start: 'top 88%', toggleActions: 'play none none none' } })
      return
    }
    if (play === false) { gsap.set(words, { yPercent: 110 }); return }
    gsap.set(words, { yPercent: 110 })
    gsap.to(words, { yPercent: 0, duration, stagger, ease: 'power4.out' })
  }, { scope: ref, dependencies: [play], revertOnUpdate: false })

  return (
    <Tag ref={ref as never} className={`inline-flex flex-wrap ${className}`}>
      {text.split(' ').map((word, i) => (
        <span key={i} className="mr-[0.25em] inline-block overflow-hidden pb-[0.05em] align-bottom">
          <span className="split-word inline-block">{word}</span>
        </span>
      ))}
    </Tag>
  )
}

function WordRevealText({ text, className = '', from = 0.15 }: { text: string; className?: string; from?: number }) {
  const ref = React.useRef<HTMLParagraphElement>(null)
  useGSAP(() => {
    const words = ref.current?.querySelectorAll<HTMLElement>('.reveal-word')
    if (!words?.length) return
    gsap.fromTo(words, { opacity: from }, {
      opacity: 1, stagger: 0.04, ease: 'none',
      scrollTrigger: { trigger: ref.current, start: 'top 82%', end: 'bottom 45%', scrub: 1 },
    })
  }, [from])
  return (
    <p ref={ref} className={className}>
      {text.split(' ').map((w, i) => (
        <span key={i} className="reveal-word mr-[0.25em] inline-block">{w}</span>
      ))}
    </p>
  )
}

function MagneticCTA({ href, children }: { href: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLAnchorElement>(null)
  const reduce = useReducedMotion()
  useGSAP(() => {
    if (reduce || !ref.current) return
    const el = ref.current
    const xTo = gsap.quickTo(el, 'x', { duration: 0.4, ease: 'power3.out' })
    const yTo = gsap.quickTo(el, 'y', { duration: 0.4, ease: 'power3.out' })
    const move = (e: MouseEvent) => {
      const r = el.getBoundingClientRect()
      xTo((e.clientX - r.left - r.width / 2) * 0.3)
      yTo((e.clientY - r.top - r.height / 2) * 0.3)
    }
    const leave = () => { xTo(0); yTo(0) }
    el.addEventListener('mousemove', move)
    el.addEventListener('mouseleave', leave)
    return () => { el.removeEventListener('mousemove', move); el.removeEventListener('mouseleave', leave) }
  }, [reduce])
  return (
    <Link ref={ref} href={href} className="group inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
      {children}
      <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </Link>
  )
}

function SectionLabel({ index, trailing, children }: { index: string; trailing?: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null)
  useGSAP(() => {
    if (!ref.current) return
    gsap.from(ref.current, {
      opacity: 0, y: 8, duration: 0.8, ease: 'power2.out',
      scrollTrigger: { trigger: ref.current, start: 'top 92%', toggleActions: 'play none none reverse' },
    })
  }, { scope: ref })
  return (
    <div ref={ref} className="flex items-center justify-between gap-4 font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
      <div>
        <span>{index}</span>
        <span className="mx-2 text-primary">/</span>
        <span>{children}</span>
      </div>
      {trailing && <span className="opacity-60">{trailing}</span>}
    </div>
  )
}

function Ambient() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <style>{`
        @keyframes nx-float-a { 0%,100%{transform:translate3d(-6%,-4%,0) scale(1)} 50%{transform:translate3d(6%,6%,0) scale(1.08)} }
        @keyframes nx-float-b { 0%,100%{transform:translate3d(4%,6%,0) scale(1)} 50%{transform:translate3d(-6%,-4%,0) scale(1.06)} }
      `}</style>
      <div className="absolute left-1/2 top-0 h-[80vh] w-[120vw] -translate-x-1/2 opacity-100 dark:opacity-40"
        style={{ background: 'radial-gradient(50% 60% at 50% 0%, color-mix(in oklch, var(--primary) 12%, transparent) 0%, transparent 70%)', animation: 'nx-float-a 22s ease-in-out infinite' }} />
      <div className="absolute bottom-0 left-1/2 h-[60vh] w-[100vw] -translate-x-1/2 opacity-100 dark:opacity-30"
        style={{ background: 'radial-gradient(50% 60% at 50% 100%, color-mix(in oklch, var(--primary) 9%, transparent) 0%, transparent 70%)', animation: 'nx-float-b 26s ease-in-out infinite' }} />
    </div>
  )
}

/* ---------------- Dashboard phone ---------------- */

function DashboardScreen() {
  const kpis = [
    { label: 'Outstanding', value: '$8.4k', accent: 'text-amber-600 dark:text-amber-400' },
    { label: 'Collected', value: '$12.4k', accent: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Open rate', value: '68%', accent: 'text-foreground' },
    { label: 'Replies', value: '3', accent: 'text-foreground' },
  ]
  const bars = [42, 68, 51, 82, 60, 92, 74]
  const activity = [
    { client: 'Northwind', what: 'Opened reminder', when: '2m' },
    { client: 'Craft Co.', what: 'Replied, paying Fri', when: '18m' },
    { client: 'Halo Labs', what: 'Reminder sent', when: '1h' },
  ]
  return (
    <div className="flex h-full flex-col gap-2">
      <motion.div initial={{ opacity: 0, y: -4 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: false }} transition={{ duration: 0.5, ease: 'easeOut' }} className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <div className="grid h-4 w-4 place-items-center rounded-sm bg-primary">
            <span className="text-[6px] font-bold text-primary-foreground">D</span>
          </div>
          <span className="text-[10px] font-semibold tracking-tight">Duely</span>
        </div>
        <span className="rounded-full bg-muted px-1.5 py-0.5 font-mono text-[6px] uppercase tracking-wider text-muted-foreground">Sep 12</span>
      </motion.div>

      <div className="grid grid-cols-2 gap-1.5">
        {kpis.map((k, i) => (
          <motion.div key={k.label} initial={{ opacity: 0, scale: 0.9 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: false }} transition={{ duration: 0.4, delay: 0.1 + i * 0.06, ease: 'easeOut' }} className="rounded-md border border-border bg-background/40 p-1.5">
            <p className="font-mono text-[6px] uppercase tracking-wider text-muted-foreground">{k.label}</p>
            <p className={`mt-0.5 text-[11px] font-semibold tabular-nums ${k.accent}`}>{k.value}</p>
          </motion.div>
        ))}
      </div>

      <motion.div initial={{ opacity: 0, y: 6 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: false }} transition={{ duration: 0.5, delay: 0.3, ease: 'easeOut' }} className="rounded-md border border-border bg-background/40 p-1.5">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[6px] uppercase tracking-wider text-muted-foreground">Cash flow</p>
          <span className="font-mono text-[6px] font-medium text-emerald-600 dark:text-emerald-400">+12.4%</span>
        </div>
        <div className="mt-1.5 flex h-10 items-end gap-0.5">
          {bars.map((h, i) => (
            <motion.div key={i} initial={{ height: 0 }} whileInView={{ height: `${h}%` }} viewport={{ once: false }} transition={{ duration: 0.6, delay: 0.4 + i * 0.05, ease: 'easeOut' }} className="flex-1 rounded-t bg-foreground/80" />
          ))}
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 6 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: false }} transition={{ duration: 0.5, delay: 0.55, ease: 'easeOut' }} className="flex-1 rounded-md border border-border bg-background/40 p-1.5">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[6px] uppercase tracking-wider text-muted-foreground">Activity</p>
          <span className="font-mono text-[6px] text-muted-foreground">Live</span>
        </div>
        <div className="mt-1 space-y-1">
          {activity.map((a, i) => (
            <div key={i} className="flex items-center justify-between gap-1">
              <div className="min-w-0">
                <p className="truncate text-[7px] font-medium">{a.client}</p>
                <p className="truncate font-mono text-[6px] text-muted-foreground">{a.what}</p>
              </div>
              <span className="shrink-0 font-mono text-[6px] text-muted-foreground">{a.when}</span>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  )
}

function PhonePreview() {
  return (
    <div className="relative mx-auto w-full max-w-[260px]">
      <div className="relative aspect-[9/19.5] overflow-hidden rounded-[2rem] border-[6px] border-zinc-800 bg-card shadow-[0_25px_60px_-20px_rgba(0,0,0,0.5)] dark:shadow-[0_25px_80px_-20px_rgba(0,0,0,0.9)]">
        <div className="flex justify-between px-5 pt-2 font-mono text-[8px] font-medium text-foreground/60">
          <span>9:41</span>
          <span className="flex items-center gap-1.5"><span>5G</span><span>▮</span></span>
        </div>
        <div className="px-4 pb-4 pt-3"><DashboardScreen /></div>
      </div>
    </div>
  )
}

/* ---------------- Sections ---------------- */

function Hero({ email, mounted, alreadySubscribed }: {
  email: string | null; mounted: boolean; alreadySubscribed: boolean
}) {
  const ref = React.useRef<HTMLElement>(null)
  const phoneRef = React.useRef<HTMLDivElement>(null)

  useGSAP(() => {
    gsap.set('.hero-sub', { opacity: 0, y: 24 })
    gsap.set('.hero-cta > *', { opacity: 0, y: 16 })
    gsap.set('.hero-badge', { opacity: 0, y: 12 })
    if (phoneRef.current) {
      gsap.set(phoneRef.current, { opacity: 0, y: 80, scale: 0.85, filter: 'blur(16px)' })
    }
  }, { scope: ref })

  useGSAP(() => {
    if (!mounted) return
    const tl = gsap.timeline({ defaults: { ease: 'power4.out' } })
    tl.to('.hero-sub', { opacity: 1, y: 0, duration: 0.9 }, 0.15)
    tl.to('.hero-cta > *', { opacity: 1, y: 0, duration: 0.7, stagger: 0.08 }, 0.4)
    tl.to('.hero-badge', { opacity: 1, y: 0, duration: 0.6 }, 0.6)
    if (phoneRef.current) {
      tl.to(phoneRef.current, { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.4 }, 0)
    }
  }, { scope: ref, dependencies: [mounted] })

  const eyebrow = alreadySubscribed ? '00 / Already subscribed' : '00 / Payment confirmed'
  const heading = alreadySubscribed ? 'Welcome back to Duely.' : 'Welcome to Duely.'
  const body = alreadySubscribed
    ? 'You already have an active subscription. Your Duely account is reserved and your early access is locked in. Nothing else to do.'
    : 'Your payment went through. You are on the list for early access, and your Duely account is reserved.'
  const badge = alreadySubscribed
    ? 'Active subscription · You are all set'
    : 'Active subscription · Early access tier'

  return (
    <section ref={ref} className="relative mx-auto max-w-[1600px] px-6 pb-32 pt-16 sm:px-10 sm:pb-40 sm:pt-24 lg:px-14 lg:pb-52">
      <p className="hero-eyebrow font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
        {eyebrow}
      </p>

      <h1 className="hero-title mt-10 max-w-[14ch] text-[clamp(3.5rem,10vw,9rem)] font-normal leading-[0.9] tracking-tighter">
        <SplitWords as="span" text={heading} stagger={0.1} play={mounted} className="block" />
      </h1>

      <div className="mt-20 grid items-start gap-16 lg:grid-cols-[1.1fr_1fr] lg:gap-28">
        <div>
          <p className="hero-sub max-w-xl text-lg leading-relaxed sm:text-xl">
            {body}
            {email ? (
              <>
                {' '}Receipt on file for{' '}
                <span className="font-medium text-foreground">{email}</span>.
              </>
            ) : null}
          </p>

          <div className="hero-cta mt-14 flex flex-wrap items-center gap-3">
            <MagneticCTA href="#next">What happens next</MagneticCTA>
            <Link href="/" className="inline-flex items-center gap-2 rounded-full border border-border px-7 py-3.5 text-sm font-medium transition-colors hover:bg-foreground/5">
              Back to home
            </Link>
          </div>

          <div className="hero-badge mt-14 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs font-medium text-primary">
            <Check className="h-3.5 w-3.5" />
            {badge}
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[300px] lg:ml-auto lg:mr-0">
          <div ref={phoneRef}><PhonePreview /></div>
        </div>
      </div>
    </section>
  )
}

function TrustStrip() {
  const ref = React.useRef<HTMLElement>(null)
  useGSAP(() => {
    if (!ref.current) return
    gsap.from('.trust-line', {
      opacity: 0, y: 14, duration: 0.8, stagger: 0.08, ease: 'power2.out',
      scrollTrigger: { trigger: ref.current, start: 'top 88%', toggleActions: 'play none none reverse' },
    })
  }, { scope: ref })

  return (
    <section ref={ref} className="mx-auto max-w-[1600px] px-6 py-16 sm:px-10 sm:py-20 lg:px-14">
      <div className="grid gap-10 border-y border-border py-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-12">
        {TRUST.map((t) => (
          <div key={t.k} className="trust-line">
            <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">{t.k}</p>
            <p className="mt-3 text-sm leading-relaxed text-foreground/80">{t.v}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function NextSteps() {
  const ref = React.useRef<HTMLElement>(null)
  useGSAP(() => {
    if (!ref.current) return
    gsap.from('.step-card', {
      opacity: 0, y: 40, filter: 'blur(6px)', duration: 1, stagger: 0.12, ease: 'power3.out',
      scrollTrigger: { trigger: ref.current, start: 'top 75%', toggleActions: 'play none none reverse' },
    })
  }, { scope: ref })

  return (
    <section ref={ref} id="next" className="mx-auto max-w-[1600px] scroll-mt-20 px-6 py-32 sm:px-10 sm:py-40 lg:px-14 lg:py-52">
      <SectionLabel index="01" trailing="3 steps">Next steps</SectionLabel>
      <h2 className="mt-10 max-w-4xl text-[clamp(3rem,7vw,6rem)] font-normal leading-[0.92] tracking-tighter">
        <SplitWords text="Three things, in order." stagger={0.08} />
      </h2>
      <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted-foreground">
        Nothing you need to do right now. Here is what will happen, and when.
      </p>

      <div className="mt-20 grid gap-12 sm:grid-cols-3 sm:gap-10">
        {NEXT_STEPS.map((s) => {
          const Icon = s.icon
          return (
            <div key={s.n} className="step-card">
              <div className="flex items-center gap-3">
                <span className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">{s.n}</span>
                <span className="h-px flex-1 bg-border" />
                <Icon className="h-4 w-4 text-primary" />
              </div>
              <h3 className="mt-6 text-2xl font-medium tracking-tight">{s.title}</h3>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">{s.body}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Capabilities() {
  const ref = React.useRef<HTMLElement>(null)
  useGSAP(() => {
    if (!ref.current) return
    gsap.from('.cap-card', {
      opacity: 0, y: 60, rotateX: -12, filter: 'blur(12px)', transformOrigin: 'center top',
      duration: 1.2, stagger: 0.1, ease: 'power3.out',
      scrollTrigger: { trigger: ref.current, start: 'top 75%', toggleActions: 'play none none reverse' },
    })
  }, { scope: ref })

  return (
    <section ref={ref} className="mx-auto max-w-[1600px] px-6 py-32 sm:px-10 sm:py-40 lg:px-14 lg:py-52">
      <SectionLabel index="02" trailing="Subscription">What you unlocked</SectionLabel>
      <h2 className="mt-10 max-w-4xl text-[clamp(3rem,7vw,6rem)] font-normal leading-[0.92] tracking-tighter">
        <SplitWords text="Four capabilities, one price." stagger={0.08} />
      </h2>
      <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted-foreground">
        Your subscription covers the full Duely platform. Here is what it does the day you log in.
      </p>

      <div className="mt-20 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {CAPABILITIES.map((c) => {
          const Icon = c.icon
          return (
            <div key={c.title} className="cap-card rounded-2xl border border-border bg-card p-6">
              <div className="grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-primary">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-6 text-lg font-medium tracking-tight">{c.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{c.body}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Status() {
  return (
    <section className="mx-auto max-w-[1600px] px-6 py-32 sm:px-10 sm:py-40 lg:px-14 lg:py-52">
      <SectionLabel index="03" trailing="In development">Status</SectionLabel>
      <div className="mt-10 grid gap-16 lg:grid-cols-[1fr_1.2fr] lg:gap-28">
        <h2 className="text-[clamp(3rem,7vw,6rem)] font-normal leading-[0.92] tracking-tighter">
          <SplitWords text="Still in active development." stagger={0.07} />
        </h2>
        <div>
          <WordRevealText from={0.1} className="text-[clamp(1.25rem,2.2vw,1.5rem)] leading-[1.5] text-muted-foreground"
            text="Duely is not finished. You paid for early access, and that is exactly what you get: the first working version, built with your feedback shaping what ships next. We are honest about where the build stands. No theatre, no over-promising." />
          <div className="mt-10 flex items-start gap-4 rounded-2xl border border-border bg-card p-6 sm:p-8">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold tracking-tight">You will hear from us.</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Every milestone ships with an email. When Duely opens to your account, you get access before public launch. If timelines change, you hear about it first, not last.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function ContactCTA() {
  const ref = React.useRef<HTMLElement>(null)
  useGSAP(() => {
    if (!ref.current) return
    gsap.from('.contact-line', {
      yPercent: 110, duration: 1.15, stagger: 0.1, ease: 'power4.out',
      scrollTrigger: { trigger: ref.current, start: 'top 80%', toggleActions: 'play none none reverse' },
    })
    gsap.from('.contact-cta', {
      opacity: 0, y: 20, duration: 0.9, ease: 'power2.out',
      scrollTrigger: { trigger: ref.current, start: 'top 60%', toggleActions: 'play none none reverse' },
    })
  }, { scope: ref })

  return (
    <section ref={ref} className="relative mx-auto max-w-[1600px] scroll-mt-20 px-6 py-32 sm:px-10 sm:py-40 lg:px-14 lg:py-52">
      <SectionLabel index="04" trailing="Direct line">Contact</SectionLabel>
      <h2 className="mt-10 max-w-6xl text-[clamp(3rem,8vw,8rem)] font-normal leading-[0.9] tracking-tighter">
        <span className="block overflow-hidden"><span className="contact-line block">Questions before</span></span>
        <span className="block overflow-hidden"><span className="contact-line block">we ship?</span></span>
      </h2>
      <p className="mt-16 max-w-md text-base leading-relaxed text-muted-foreground">
        Real answers from the person building Duely. Reply to your receipt, or send us a note directly.
      </p>
      <div className="contact-cta mt-16 flex flex-wrap items-center gap-4">
        <MagneticCTA href="/contact">Talk to us</MagneticCTA>
        <Link href="/" className="inline-flex items-center gap-2 rounded-full border border-border px-7 py-3.5 text-sm font-medium transition-colors hover:bg-foreground/5">
          Back to home
        </Link>
      </div>
    </section>
  )
}

/* ---------------- Main ---------------- */

export function DuelySuccessClient({
  email,
  alreadySubscribed = false,
}: {
  email: string | null
  alreadySubscribed?: boolean
}) {
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => { setMounted(true) }, [])

  return (
    <main id="main" className="relative min-h-screen bg-background text-foreground">
      <Ambient />

      <header className="border-b border-border/60">
        <div className="mx-auto flex h-20 max-w-[1600px] items-center justify-between px-6 sm:h-24 sm:px-10 lg:px-14">
          <Link href="/" className="text-2xl font-medium lowercase tracking-tight sm:text-3xl">nexlydevs</Link>
          <Link href="/" className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground transition-colors hover:text-foreground">
            Back to home
          </Link>
        </div>
      </header>

      <Hero email={email} mounted={mounted} alreadySubscribed={alreadySubscribed} />
      <TrustStrip />
      <NextSteps />
      <Capabilities />
      <Status />
      <ContactCTA />

      <footer className="mx-auto max-w-[1600px] border-t border-border/60 px-6 py-10 sm:px-10 lg:px-14">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">Duely by NexlyDevs. You are one of the first.</p>
          <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
            {alreadySubscribed ? 'Already subscribed' : 'Receipt sent'} · {email || 'check inbox'}
          </p>
        </div>
      </footer>
    </main>
  )
}