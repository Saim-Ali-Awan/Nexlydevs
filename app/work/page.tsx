'use client'

import * as React from 'react'
import Link from 'next/link'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowUpRight,
  ArrowDown,
  Plug,
  Mail,
  CheckCircle2,
  BarChart3,
} from 'lucide-react'

gsap.registerPlugin(ScrollTrigger)

/* ---------------- Data ---------------- */

const TRUST = [
  {
    k: 'Built in the open',
    v: 'Every commit, every decision, every delay is written down. No black box, no vague roadmaps.',
  },
  {
    k: 'Replies within a day',
    v: 'Real answers from the person writing the code. No bots, no sales funnels, no ticket queues.',
  },
  {
    k: 'Your data stays yours',
    v: 'Duely reads your invoices through your own payment provider. It never owns your customer data.',
  },
  {
    k: 'Shipped when it is ready',
    v: 'Honest timelines, no theatre. If the build is not stable, it does not launch. Simple as that.',
  },
]

const STEPS = [
  {
    id: 'connect',
    kicker: 'Connect',
    title: 'Duely plugs into your payment system.',
    body: 'It reads your existing invoices and payments through the provider you already use. No migration, no new ledger to maintain. The moment a payment status changes, Duely knows.',
    icon: Plug,
    bullets: ['Reads existing invoices', 'Real-time payment sync', 'Zero data re-entry'],
  },
  {
    id: 'track',
    kicker: 'Track',
    title: 'Every reminder, tracked to the open.',
    body: 'Each client email Duely sends is logged the moment it lands. You see who opened it, who ignored it, and who never received it, per invoice, per client, per day.',
    icon: Mail,
    bullets: ['Delivery confirmed', 'Open tracking', 'Per-client history'],
  },
  {
    id: 'respond',
    kicker: 'Respond',
    title: 'Know who replied before you chase.',
    body: 'Client responses are matched back to the invoice automatically. No more wondering whether the message arrived. The reply sits next to the invoice, with the exact quote and timestamp.',
    icon: CheckCircle2,
    bullets: ['Auto-matched replies', 'Reply snippets', 'Follow-up suggestions'],
  },
  {
    id: 'decide',
    kicker: 'Decide',
    title: 'One dashboard for the head of payments.',
    body: 'Outstanding balance, open emails, replied clients, cash expected this week. Every metric they need to make a decision, on one screen. Built on a personal dashboard layer, branded to your business.',
    icon: BarChart3,
    bullets: ['Custom metrics', 'Personalised layout', 'Real-time sync'],
  },
]

const ROADMAP = [
  {
    label: 'Shipped',
    tone: 'done' as const,
    items: [
      'Payment system integration with Stripe',
      'Outbound reminder scheduling',
      'Open tracking on every email sent',
      'Reply matching against live invoices',
      'Owner dashboard with live cash-flow metrics',
    ],
  },
  {
    label: 'In progress',
    tone: 'progress' as const,
    items: [
      'Second payment provider integration',
      'Team seat management for larger finance teams',
      'Automated tone-matched reminders for repeat late payers',
    ],
  },
  {
    label: 'Not started',
    tone: 'pending' as const,
    items: [
      'Mobile app for on-the-go payment checks',
      'Webhook exports to external accounting tools',
      'Multi-currency support',
    ],
  },
]

const PRINCIPLES = [
  {
    title: 'Niche first',
    body: 'Built for one industry at a time, not the average of all of them.',
  },
  {
    title: 'Ship early',
    body: 'Launch, then sharpen. Real users teach more than any planning cycle.',
  },
  {
    title: 'Built to last',
    body: 'Clean code, documented, handed over. Never locked in.',
  },
  {
    title: 'Say less',
    body: 'Good software does not ask for attention. It does its job and gets out of the way.',
  },
]

/* ---------------- Primitives ---------------- */

function SplitWords({
  text,
  className = '',
  as: Tag = 'span',
  stagger = 0.07,
  duration = 1.1,
  play,
}: {
  text: string
  className?: string
  as?: 'span' | 'h1' | 'h2' | 'h3'
  stagger?: number
  duration?: number
  play?: boolean
}) {
  const ref = React.useRef<HTMLElement>(null)
  useGSAP(
    () => {
      const words = ref.current?.querySelectorAll<HTMLElement>('.split-word')
      if (!words?.length) return
      if (play === undefined) {
        gsap.fromTo(
          words,
          { yPercent: 110 },
          {
            yPercent: 0,
            duration,
            stagger,
            ease: 'power4.out',
            scrollTrigger: {
              trigger: ref.current,
              start: 'top 88%',
              toggleActions: 'play none none none',
            },
          }
        )
        return
      }
      if (play === false) {
        gsap.set(words, { yPercent: 110 })
        return
      }
      gsap.set(words, { yPercent: 110 })
      gsap.to(words, { yPercent: 0, duration, stagger, ease: 'power4.out' })
    },
    { scope: ref, dependencies: [play], revertOnUpdate: false }
  )

  return (
    <Tag ref={ref as never} className={`inline-flex flex-wrap ${className}`}>
      {text.split(' ').map((word, i) => (
        <span
          key={i}
          className="mr-[0.25em] inline-block overflow-hidden pb-[0.05em] align-bottom"
        >
          <span className="split-word inline-block">{word}</span>
        </span>
      ))}
    </Tag>
  )
}

function SplitChars({
  text,
  className = '',
  stagger = 0.02,
  play,
}: {
  text: string
  className?: string
  stagger?: number
  play?: boolean
}) {
  const ref = React.useRef<HTMLSpanElement>(null)
  useGSAP(
    () => {
      const chars = ref.current?.querySelectorAll<HTMLElement>('.split-char')
      if (!chars?.length) return
      if (play === false) {
        gsap.set(chars, { yPercent: 110 })
        return
      }
      gsap.set(chars, { yPercent: 110 })
      gsap.to(chars, {
        yPercent: 0,
        duration: 0.8,
        stagger,
        ease: 'power4.out',
      })
    },
    { scope: ref, dependencies: [play], revertOnUpdate: false }
  )
  return (
    <span ref={ref} className={className}>
      {text.split('').map((ch, i) => (
        <span key={i} className="inline-block overflow-hidden align-bottom">
          <span className="split-char inline-block">
            {ch === ' ' ? '\u00A0' : ch}
          </span>
        </span>
      ))}
    </span>
  )
}

function WordRevealText({
  text,
  className = '',
  from = 0.15,
}: {
  text: string
  className?: string
  from?: number
}) {
  const ref = React.useRef<HTMLParagraphElement>(null)
  useGSAP(() => {
    const words = ref.current?.querySelectorAll<HTMLElement>('.reveal-word')
    if (!words?.length) return
    gsap.fromTo(
      words,
      { opacity: from },
      {
        opacity: 1,
        stagger: 0.04,
        ease: 'none',
        scrollTrigger: {
          trigger: ref.current,
          start: 'top 82%',
          end: 'bottom 45%',
          scrub: 1,
        },
      }
    )
  }, [from])
  return (
    <p ref={ref} className={className}>
      {text.split(' ').map((w, i) => (
        <span key={i} className="reveal-word mr-[0.25em] inline-block">
          {w}
        </span>
      ))}
    </p>
  )
}

function MagneticCTA({
  href,
  children,
}: {
  href: string
  children: React.ReactNode
}) {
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
    const leave = () => {
      xTo(0)
      yTo(0)
    }
    el.addEventListener('mousemove', move)
    el.addEventListener('mouseleave', leave)
    return () => {
      el.removeEventListener('mousemove', move)
      el.removeEventListener('mouseleave', leave)
    }
  }, [reduce])
  return (
    <Link
      ref={ref}
      href={href}
      className="group inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
    >
      {children}
      <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </Link>
  )
}

function SectionLabel({
  index,
  trailing,
  children,
}: {
  index: string
  trailing?: string
  children: React.ReactNode
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  useGSAP(
    () => {
      if (!ref.current) return
      gsap.from(ref.current, {
        opacity: 0,
        y: 8,
        duration: 0.8,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: ref.current,
          start: 'top 92%',
          toggleActions: 'play none none reverse',
        },
      })
    },
    { scope: ref }
  )
  return (
    <div
      ref={ref}
      className="flex items-center justify-between gap-4 font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground"
    >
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
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <style>{`
        @keyframes nx-float-a { 0%,100%{transform:translate3d(-6%,-4%,0) scale(1)} 50%{transform:translate3d(6%,6%,0) scale(1.08)} }
        @keyframes nx-float-b { 0%,100%{transform:translate3d(4%,6%,0) scale(1)} 50%{transform:translate3d(-6%,-4%,0) scale(1.06)} }
      `}</style>
      <div
        className="absolute left-1/2 top-0 h-[80vh] w-[120vw] -translate-x-1/2 opacity-100 dark:opacity-40"
        style={{
          background:
            'radial-gradient(50% 60% at 50% 0%, color-mix(in oklch, var(--primary) 12%, transparent) 0%, transparent 70%)',
          animation: 'nx-float-a 22s ease-in-out infinite',
        }}
      />
      <div
        className="absolute bottom-0 left-1/2 h-[60vh] w-[100vw] -translate-x-1/2 opacity-100 dark:opacity-30"
        style={{
          background:
            'radial-gradient(50% 60% at 50% 100%, color-mix(in oklch, var(--primary) 9%, transparent) 0%, transparent 70%)',
          animation: 'nx-float-b 26s ease-in-out infinite',
        }}
      />
    </div>
  )
}

/* ---------------- Phone dashboard ---------------- */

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
      <motion.div
        initial={{ opacity: 0, y: -4 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: false }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="flex items-center justify-between"
      >
        <div className="flex items-center gap-1.5">
          <div className="grid h-4 w-4 place-items-center rounded-sm bg-primary">
            <span className="text-[6px] font-bold text-primary-foreground">D</span>
          </div>
          <span className="text-[10px] font-semibold tracking-tight">Duely</span>
        </div>
        <span className="rounded-full bg-muted px-1.5 py-0.5 font-mono text-[6px] uppercase tracking-wider text-muted-foreground">
          Sep 12
        </span>
      </motion.div>

      <div className="grid grid-cols-2 gap-1.5">
        {kpis.map((k, i) => (
          <motion.div
            key={k.label}
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: false }}
            transition={{ duration: 0.4, delay: 0.1 + i * 0.06, ease: 'easeOut' }}
            className="rounded-md border border-border bg-background/40 p-1.5"
          >
            <p className="font-mono text-[6px] uppercase tracking-wider text-muted-foreground">
              {k.label}
            </p>
            <p className={`mt-0.5 text-[11px] font-semibold tabular-nums ${k.accent}`}>
              {k.value}
            </p>
          </motion.div>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 6 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: false }}
        transition={{ duration: 0.5, delay: 0.3, ease: 'easeOut' }}
        className="rounded-md border border-border bg-background/40 p-1.5"
      >
        <div className="flex items-center justify-between">
          <p className="font-mono text-[6px] uppercase tracking-wider text-muted-foreground">
            Cash flow
          </p>
          <span className="font-mono text-[6px] font-medium text-emerald-600 dark:text-emerald-400">
            +12.4%
          </span>
        </div>
        <div className="mt-1.5 flex h-10 items-end gap-0.5">
          {bars.map((h, i) => (
            <motion.div
              key={i}
              initial={{ height: 0 }}
              whileInView={{ height: `${h}%` }}
              viewport={{ once: false }}
              transition={{ duration: 0.6, delay: 0.4 + i * 0.05, ease: 'easeOut' }}
              className="flex-1 rounded-t bg-foreground/80"
            />
          ))}
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 6 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: false }}
        transition={{ duration: 0.5, delay: 0.55, ease: 'easeOut' }}
        className="flex-1 rounded-md border border-border bg-background/40 p-1.5"
      >
        <div className="flex items-center justify-between">
          <p className="font-mono text-[6px] uppercase tracking-wider text-muted-foreground">
            Activity
          </p>
          <span className="font-mono text-[6px] text-muted-foreground">Live</span>
        </div>
        <div className="mt-1 space-y-1">
          {activity.map((a, i) => (
            <div key={i} className="flex items-center justify-between gap-1">
              <div className="min-w-0">
                <p className="truncate text-[7px] font-medium">{a.client}</p>
                <p className="truncate font-mono text-[6px] text-muted-foreground">
                  {a.what}
                </p>
              </div>
              <span className="shrink-0 font-mono text-[6px] text-muted-foreground">
                {a.when}
              </span>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  )
}

function PhoneMockup() {
  return (
    <div className="relative mx-auto w-full max-w-[260px]">
      <div className="relative aspect-[9/19.5] overflow-hidden rounded-[2rem] border-[6px] border-zinc-800 bg-card shadow-[0_25px_60px_-20px_rgba(0,0,0,0.5)] dark:shadow-[0_25px_80px_-20px_rgba(0,0,0,0.9)]">
        <div className="flex justify-between px-5 pt-2 font-mono text-[8px] font-medium text-foreground/60">
          <span>9:41</span>
          <span className="flex items-center gap-1.5">
            <span>5G</span>
            <span>▮</span>
          </span>
        </div>
        <div className="px-4 pb-4 pt-3">
          <DashboardScreen />
        </div>
      </div>
    </div>
  )
}

/* ---------------- Sections ---------------- */

function Hero() {
  const ref = React.useRef<HTMLElement>(null)
  const phoneRef = React.useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  useGSAP(
    () => {
      gsap.set('.hero-sub', { opacity: 0, y: 24 })
      gsap.set('.hero-cta > *', { opacity: 0, y: 16 })
      gsap.set('.hero-scroll', { opacity: 0, y: 12 })
      if (phoneRef.current) {
        gsap.set(phoneRef.current, {
          opacity: 0,
          y: 80,
          scale: 0.85,
          filter: 'blur(16px)',
        })
      }
    },
    { scope: ref }
  )

  useGSAP(
    () => {
      if (!mounted) return
      const tl = gsap.timeline({ defaults: { ease: 'power4.out' } })
      tl.to('.hero-sub', { opacity: 1, y: 0, duration: 0.9 }, 0.15)
      tl.to('.hero-cta > *', { opacity: 1, y: 0, duration: 0.7, stagger: 0.08 }, 0.4)
      tl.to('.hero-scroll', { opacity: 1, y: 0, duration: 0.6 }, 0.7)
      if (phoneRef.current) {
        tl.to(
          phoneRef.current,
          { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.4 },
          0
        )
      }
    },
    { scope: ref, dependencies: [mounted] }
  )

  useGSAP(
    () => {
      if (!phoneRef.current) return
      gsap.to(phoneRef.current, {
        yPercent: -14,
        ease: 'none',
        scrollTrigger: {
          trigger: ref.current,
          start: 'top top',
          end: 'bottom top',
          scrub: 1,
        },
      })
    },
    { scope: ref }
  )

  return (
    <section
      ref={ref}
      className="relative mx-auto max-w-[1600px] px-6 pb-32 pt-16 sm:px-10 sm:pb-44 sm:pt-24 lg:px-14 lg:pb-56"
    >
      <p className="hero-eyebrow font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
        <SplitChars text="Work / Duely" play={mounted} stagger={0.02} />
      </p>

      <h1 className="hero-title mt-10 max-w-[14ch] text-[clamp(3.5rem,10vw,9rem)] font-normal leading-[0.9] tracking-tighter">
        <SplitWords
          as="span"
          text="We build one product at a time."
          stagger={0.1}
          play={mounted}
          className="block"
        />
      </h1>

      <div className="mt-20 grid items-start gap-16 lg:grid-cols-[1.1fr_1fr] lg:gap-28">
        <div>
          <p className="hero-sub max-w-xl text-lg leading-relaxed sm:text-xl">
            Right now, that product is Duely. A payment recovery platform for
            small and mid-sized businesses. Nothing else is in the queue. Every
            line of code goes into this build until it earns the right to exist
            at scale.
          </p>

          <div className="hero-cta mt-14 flex flex-wrap items-center gap-3">
            <MagneticCTA href="#product">See how Duely works</MagneticCTA>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 rounded-full border border-border px-7 py-3.5 text-sm font-medium transition-colors hover:bg-foreground/5"
            >
              Get Duely
            </Link>
          </div>

          <div className="hero-scroll mt-20 flex items-center gap-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
              Scroll
            </span>
            <div className="relative h-8 w-[1px] overflow-hidden bg-border">
              <motion.div
                animate={{ y: ['-100%', '100%'] }}
                transition={{
                  duration: 1.8,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                className="absolute inset-x-0 h-4 bg-foreground"
              />
            </div>
            <ArrowDown
              className="h-3.5 w-3.5 text-muted-foreground"
              strokeWidth={1.5}
            />
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[300px] lg:ml-auto lg:mr-0">
          <div ref={phoneRef}>
            <PhoneMockup />
          </div>
        </div>
      </div>
    </section>
  )
}

function TrustStrip() {
  const ref = React.useRef<HTMLElement>(null)
  useGSAP(
    () => {
      if (!ref.current) return
      gsap.from('.trust-line', {
        opacity: 0,
        y: 14,
        duration: 0.8,
        stagger: 0.08,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: ref.current,
          start: 'top 88%',
          toggleActions: 'play none none reverse',
        },
      })
    },
    { scope: ref }
  )

  return (
    <section
      ref={ref}
      className="mx-auto max-w-[1600px] px-6 py-16 sm:px-10 sm:py-20 lg:px-14"
    >
      <div className="grid gap-10 border-y border-border py-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-12">
        {TRUST.map((t) => (
          <div key={t.k} className="trust-line">
            <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
              {t.k}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-foreground/80">
              {t.v}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}

function Problem() {
  return (
    <section className="mx-auto max-w-[1600px] px-6 py-32 sm:px-10 sm:py-40 lg:px-14 lg:py-52">
      <div className="grid gap-16 lg:grid-cols-[1fr_1.2fr] lg:gap-28">
        <div>
          <SectionLabel index="00" trailing="The problem">
            Context
          </SectionLabel>
          <h2 className="mt-10 text-[clamp(2.5rem,5.5vw,4.5rem)] font-normal leading-[0.95] tracking-tighter">
            <SplitWords
              text="Chasing late payments is manual work that eats hours."
              stagger={0.07}
            />
          </h2>
        </div>
        <div>
          <WordRevealText
            from={0.1}
            className="text-[clamp(1.15rem,2.2vw,1.5rem)] leading-[1.5] text-muted-foreground"
            text="Most small businesses track unpaid invoices in a spreadsheet or in someone's head. Reminders get sent by hand. Replies get buried in an inbox. The head of payments cannot answer who owes us money this week without opening three systems and cross-checking two spreadsheets. The work is invisible until it becomes a cash-flow problem. Duely exists to make that work visible, automated, and answerable in one place."
          />
        </div>
      </div>
    </section>
  )
}

function Product() {
  const ref = React.useRef<HTMLElement>(null)
  useGSAP(
    () => {
      if (!ref.current) return
      gsap.from('.step-block', {
        opacity: 0,
        y: 40,
        filter: 'blur(6px)',
        duration: 1,
        stagger: 0.15,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: ref.current,
          start: 'top 75%',
          toggleActions: 'play none none reverse',
        },
      })
    },
    { scope: ref }
  )

  return (
    <section
      ref={ref}
      id="product"
      className="mx-auto max-w-[1600px] scroll-mt-20 px-6 py-32 sm:px-10 sm:py-40 lg:px-14 lg:py-52"
    >
      <SectionLabel index="01" trailing="Four steps">
        How it works
      </SectionLabel>
      <h2 className="mt-10 max-w-4xl text-[clamp(3rem,7vw,6rem)] font-normal leading-[0.92] tracking-tighter">
        <SplitWords text="From unpaid invoice to one clear answer." stagger={0.08} />
      </h2>
      <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted-foreground">
        Four steps, in order. No magic, no middleware, no migration project.
      </p>

      <div className="mt-20 space-y-20">
        {STEPS.map((step, i) => {
          const Icon = step.icon
          return (
            <div
              key={step.id}
              className="step-block grid gap-8 border-t border-border pt-12 lg:grid-cols-[1fr_2fr] lg:gap-20"
            >
              <div className="flex items-start gap-4">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                    {String(i + 1).padStart(2, '0')} / {step.kicker}
                  </p>
                </div>
              </div>
              <div>
                <h3 className="text-[clamp(1.5rem,3vw,2.25rem)] font-normal leading-[1.1] tracking-tight">
                  {step.title}
                </h3>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
                  {step.body}
                </p>
                <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3">
                  {step.bullets.map((b) => (
                    <li
                      key={b}
                      className="flex items-center gap-2.5 font-mono text-xs text-muted-foreground"
                    >
                      <span className="h-[1px] w-3 bg-muted-foreground/50" />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function DashboardSection() {
  return (
    <section className="mx-auto max-w-[1600px] px-6 py-32 sm:px-10 sm:py-40 lg:px-14 lg:py-52">
      <div className="grid items-center gap-16 lg:grid-cols-[1.2fr_1fr] lg:gap-28">
        <div>
          <SectionLabel index="02" trailing="The dashboard">
            Decide
          </SectionLabel>
          <h2 className="mt-10 text-[clamp(2.5rem,5.5vw,4.5rem)] font-normal leading-[0.95] tracking-tighter">
            <SplitWords text="One screen for the entire collections process." stagger={0.07} />
          </h2>
          <WordRevealText
            from={0.1}
            className="mt-8 max-w-xl text-lg leading-relaxed text-muted-foreground"
            text="The head of payments opens one tab and sees what is outstanding, what has been collected, who has been emailed, who has opened the reminder, and who has replied. No other software. No other tab. No spreadsheet behind it. What they see is what is real."
          />
          <div className="mt-10 grid grid-cols-2 gap-x-10 gap-y-6 sm:grid-cols-3">
            {[
              { k: 'Outstanding', v: 'Live' },
              { k: 'Collected', v: 'Live' },
              { k: 'Open rate', v: 'Live' },
              { k: 'Replies', v: 'Live' },
              { k: 'Cash expected', v: 'Live' },
              { k: 'Activity', v: 'Live' },
            ].map((m) => (
              <div key={m.k}>
                <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                  {m.k}
                </p>
                <p className="mt-1 text-sm font-medium text-foreground">{m.v}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="mx-auto w-full max-w-[300px] lg:ml-auto lg:mr-0">
          <PhoneMockup />
        </div>
      </div>
    </section>
  )
}

function Roadmap() {
  const ref = React.useRef<HTMLElement>(null)
  useGSAP(
    () => {
      if (!ref.current) return
      gsap.from('.roadmap-group', {
        opacity: 0,
        y: 40,
        duration: 1,
        stagger: 0.12,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: ref.current,
          start: 'top 75%',
          toggleActions: 'play none none reverse',
        },
      })
    },
    { scope: ref }
  )

  const toneMap = {
    done: {
      dot: 'bg-emerald-500',
      label: 'text-emerald-700 dark:text-emerald-400',
      prefix: '',
    },
    progress: {
      dot: 'bg-amber-500',
      label: 'text-amber-700 dark:text-amber-400',
      prefix: '',
    },
    pending: {
      dot: 'bg-muted-foreground/40',
      label: 'text-muted-foreground',
      prefix: '',
    },
  }

  return (
    <section
      ref={ref}
      className="mx-auto max-w-[1600px] px-6 py-32 sm:px-10 sm:py-40 lg:px-14 lg:py-52"
    >
      <SectionLabel index="03" trailing="Honest status">
        Roadmap
      </SectionLabel>
      <h2 className="mt-10 max-w-4xl text-[clamp(3rem,7vw,6rem)] font-normal leading-[0.92] tracking-tighter">
        <SplitWords text="What is shipped, and what is not." stagger={0.08} />
      </h2>
      <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted-foreground">
        Duely is in active development. Below is the current state of the build.
        No fake dates, no vague promises. If it moves, it moves here first.
      </p>

      <div className="mt-20 grid gap-12 sm:grid-cols-3 sm:gap-10">
        {ROADMAP.map((group) => {
          const tone = toneMap[group.tone]
          return (
            <div
              key={group.label}
              className="roadmap-group border-t border-border pt-8"
            >
              <div className="flex items-center gap-2.5">
                <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
                <p
                  className={`font-mono text-[10px] uppercase tracking-[0.25em] ${tone.label}`}
                >
                  {group.label}
                </p>
              </div>
              <ul className="mt-6 space-y-3.5">
                {group.items.map((item) => (
                  <li
                    key={item}
                    className="text-sm leading-relaxed text-foreground/80"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Principles() {
  const ref = React.useRef<HTMLElement>(null)
  useGSAP(
    () => {
      if (!ref.current) return
      gsap.from('.principle-row', {
        opacity: 0,
        x: -40,
        filter: 'blur(6px)',
        duration: 0.9,
        stagger: 0.12,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: ref.current,
          start: 'top 75%',
          toggleActions: 'play none none reverse',
        },
      })
    },
    { scope: ref }
  )

  return (
    <section
      ref={ref}
      className="mx-auto max-w-[1600px] px-6 py-32 sm:px-10 sm:py-40 lg:px-14 lg:py-52"
    >
      <div className="grid gap-20 lg:grid-cols-[1fr_2fr] lg:gap-28">
        <div>
          <SectionLabel index="04" trailing="04 rules">
            Principles
          </SectionLabel>
          <h2 className="mt-10 text-[clamp(3rem,7vw,6rem)] font-normal leading-[0.92] tracking-tighter">
            <SplitWords text="How this gets built." stagger={0.08} />
          </h2>
        </div>
        <div className="space-y-14">
          {PRINCIPLES.map((p, i) => (
            <div
              key={p.title}
              className="principle-row grid gap-6 sm:grid-cols-[3rem_1fr]"
            >
              <div className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
                {String(i + 1).padStart(2, '0')}
              </div>
              <div>
                <h3 className="text-xl font-medium tracking-tight">{p.title}</h3>
                <p className="mt-3 max-w-xl text-base leading-relaxed text-muted-foreground">
                  {p.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Philosophy() {
  return (
    <section className="mx-auto max-w-[1600px] px-6 py-32 sm:px-10 sm:py-40 lg:px-14 lg:py-52">
      <div className="mx-auto max-w-3xl text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
          Principle
        </p>
        <WordRevealText
          from={0.1}
          className="mt-12 text-[clamp(1.75rem,3.5vw,3rem)] leading-[1.3] tracking-tight"
          text="Good software does not ask for attention. It does its job and gets out of the way."
        />
      </div>
    </section>
  )
}

function Contact() {
  const ref = React.useRef<HTMLElement>(null)
  useGSAP(
    () => {
      if (!ref.current) return
      gsap.from('.contact-line', {
        yPercent: 110,
        duration: 1.15,
        stagger: 0.1,
        ease: 'power4.out',
        scrollTrigger: {
          trigger: ref.current,
          start: 'top 80%',
          toggleActions: 'play none none reverse',
        },
      })
      gsap.from('.contact-cta', {
        opacity: 0,
        y: 20,
        duration: 0.9,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: ref.current,
          start: 'top 60%',
          toggleActions: 'play none none reverse',
        },
      })
    },
    { scope: ref }
  )

  return (
    <section
      ref={ref}
      id="contact"
      className="relative mx-auto max-w-[1600px] scroll-mt-20 px-6 py-32 sm:px-10 sm:py-40 lg:px-14 lg:py-52"
    >
      <SectionLabel index="05" trailing="Direct line">
        Contact
      </SectionLabel>
      <h2 className="mt-10 max-w-6xl text-[clamp(3rem,8vw,8rem)] font-normal leading-[0.9] tracking-tighter">
        <span className="block overflow-hidden">
          <span className="contact-line block">Questions about</span>
        </span>
        <span className="block overflow-hidden">
          <span className="contact-line block">how this gets built?</span>
        </span>
      </h2>
      <p className="mt-16 max-w-md text-base leading-relaxed text-muted-foreground">
        Real answers from the person writing the code. If Duely is a fit for your
        business, we reply within a day.
      </p>
      <div className="contact-cta mt-16 flex flex-wrap items-center gap-4">
        <MagneticCTA href="/contact">Talk to us</MagneticCTA>
        <Link
          href="/pricing"
          className="inline-flex items-center gap-2 rounded-full border border-border px-7 py-3.5 text-sm font-medium transition-colors hover:bg-foreground/5"
        >
          See Duely plans
        </Link>
      </div>
    </section>
  )
}

/* ---------------- Page ---------------- */

export default function WorkPage() {
  return (
    <>
      <Ambient />
      <main className="relative pt-20 sm:pt-24">
        <Hero />
        <TrustStrip />
        <Problem />
        <Product />
        <DashboardSection />
        <Roadmap />
        <Principles />
        <Philosophy />
        <Contact />
      </main>
    </>
  )
}