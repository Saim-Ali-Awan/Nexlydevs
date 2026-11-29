'use client'

import * as React from 'react'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { Check, ArrowRight, Mail, Rocket, Clock, Sparkles } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'

const EASE = [0.16, 1, 0.3, 1] as const

const NEXT_STEPS = [
  {
    icon: Mail,
    title: 'Confirmation email',
    body: 'Check your inbox. We have sent your receipt and a link to your Duely account.',
  },
  {
    icon: Clock,
    title: 'Onboarding call',
    body: 'Within 48 hours, our team will reach out to schedule your setup walkthrough.',
  },
  {
    icon: Rocket,
    title: 'Early access',
    body: 'You will be among the first to use Duely when it launches. Watch your inbox.',
  },
]

export function WelcomeClient() {
  const reduce = useReducedMotion()
  const m = (d: number, y = 16) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.7, ease: EASE, delay: d },
        }

  return (
    <main className="relative min-h-screen bg-background text-foreground">
      {/* Ambient violet glow */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div
          className="absolute left-1/2 top-0 h-[60vh] w-[120vw] -translate-x-1/2 opacity-60 dark:opacity-40"
          style={{
            background:
              'radial-gradient(50% 60% at 50% 0%, color-mix(in oklch, var(--primary) 14%, transparent) 0%, transparent 70%)',
          }}
        />
      </div>

      {/* Minimal top bar */}
      <header className="border-b border-border/60">
        <div className="mx-auto flex h-20 max-w-[1600px] items-center justify-between px-6 sm:h-24 sm:px-10 lg:px-14">
          <Link
            href="/"
            className="text-2xl sm:text-3xl font-medium tracking-tight lowercase"
          >
            nexlydevs
          </Link>
          <Link
            href="/"
            className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground hover:text-foreground transition-colors"
          >
            Back to home
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-[1600px] px-6 pb-24 pt-20 sm:px-10 sm:pt-28 lg:px-14">
        <div className="mx-auto max-w-3xl">
          {/* Success badge */}
          <motion.div
            initial={reduce ? false : { opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary"
          >
            <Check className="h-3.5 w-3.5" />
            Payment confirmed
          </motion.div>

          {/* Heading */}
          <motion.h1
            {...m(0.1)}
            className="mt-8 text-[clamp(2.5rem,7vw,5.5rem)] font-normal leading-[0.95] tracking-tighter"
          >
            Welcome to <span className="text-primary">Duely</span>.
          </motion.h1>

          <motion.p
            {...m(0.25, 12)}
            className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground"
          >
            Your payment went through. You are officially on the list.
          </motion.p>

          {/* Development phase notice */}
          <motion.div
            {...m(0.4)}
            className="mt-12 rounded-2xl border border-border bg-card p-6 sm:p-8"
          >
            <div className="flex items-start gap-4">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold tracking-tight">
                  Duely is in active development.
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  We are building it carefully, one feature at a time. Your early
                  access means you will get the first working version and can
                  shape what it becomes. You will receive an email the moment we
                  open the doors.
                </p>
              </div>
            </div>
          </motion.div>

          {/* What happens next */}
          <div className="mt-20">
            <motion.p
              {...m(0.55, 8)}
              className="font-mono text-[11px] uppercase tracking-[0.25em] text-muted-foreground"
            >
              What happens next
            </motion.p>
            <ul className="mt-8 space-y-8">
              {NEXT_STEPS.map((step, i) => (
                <motion.li
                  key={step.title}
                  initial={reduce ? false : { opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.6, delay: 0.7 + i * 0.1, ease: EASE }}
                  className="flex items-start gap-4"
                >
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-border bg-background text-foreground">
                    <step.icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-medium tracking-tight">
                      {step.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      {step.body}
                    </p>
                  </div>
                </motion.li>
              ))}
            </ul>
          </div>

          {/* CTAs — styled as buttons (Base UI: links are styled directly
              with buttonVariants instead of rendering them as a Button) */}
          <motion.div
            {...m(1.1, 12)}
            className="mt-16 flex flex-wrap items-center gap-3"
          >
            <Link
              href="/"
              className={buttonVariants({ size: 'lg', className: 'rounded-full' })}
            >
              Back to home <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
            <Link
              href="/contact"
              className={buttonVariants({
                variant: 'outline',
                size: 'lg',
                className: 'rounded-full',
              })}
            >
              Questions? Contact us
            </Link>
          </motion.div>
        </div>
      </section>

      <footer className="mx-auto max-w-[1600px] border-t border-border/60 px-6 py-8 sm:px-10 lg:px-14">
        <p className="text-center text-xs text-muted-foreground">Duely by NexlyDevs</p>
      </footer>
    </main>
  )
}