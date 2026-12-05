"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import confetti from "canvas-confetti"
import { motion, useReducedMotion, AnimatePresence } from "framer-motion"
import { useGSAP } from "@gsap/react"
import gsap from "gsap"
import {
  CheckCircle2, ArrowRight, Loader2, AlertCircle,
  Plug, Mail, CheckCheck, BarChart3, Sparkles,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"

gsap.registerPlugin(useGSAP)

const EASE = [0.16, 1, 0.3, 1] as const

const FEATURES = [
  { icon: Plug, title: "Connect", body: "Reads your existing invoices and payments instantly. No migration required." },
  { icon: Mail, title: "Track", body: "Every reminder email logged. See exactly who opened it, ignored it, or replied." },
  { icon: CheckCheck, title: "Respond", body: "Client replies matched back to invoices automatically. No more chasing." },
  { icon: BarChart3, title: "Decide", body: "One dashboard with every metric the head of payments needs to decide." },
]

/* ─────────────────────────────────────────────────────────
   ANIMATION PRIMITIVES
   ───────────────────────────────────────────────────────── */

// GSAP Character-by-Character Reveal
function SplitText({ text, className = "", delay = 0 }: { text: string; className?: string; delay?: number }) {
  const ref = React.useRef<HTMLSpanElement>(null)
  const reduce = useReducedMotion()

  useGSAP(() => {
    if (reduce || !ref.current) return
    const chars = ref.current.querySelectorAll(".char")
    
    gsap.fromTo(chars, 
      { opacity: 0, y: 40, rotateX: -90, filter: "blur(12px)" },
      {
        opacity: 1,
        y: 0,
        rotateX: 0,
        filter: "blur(0px)",
        duration: 1.2,
        stagger: 0.03,
        ease: "back.out(1.7)",
        delay: delay,
      }
    )
  }, { scope: ref })

  return (
    <span ref={ref} className={`inline-block ${className}`} style={{ perspective: "1000px" }}>
      {text.split("").map((char, i) => (
        <span key={i} className="char inline-block">
          {char === " " ? "\u00A0" : char}
        </span>
      ))}
    </span>
  )
}

// Framer Motion Blur Fade In
function BlurFade({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion()
  if (reduce) return <div className={className}>{children}</div>
  return (
    <motion.div
      initial={{ opacity: 0, filter: "blur(20px)", y: 20, scale: 0.95 }}
      animate={{ opacity: 1, filter: "blur(0px)", y: 0, scale: 1 }}
      transition={{ duration: 1, delay, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// Magnetic Button (GSAP)
function MagneticButton({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled: boolean }) {
  const ref = React.useRef<HTMLButtonElement>(null)
  const reduce = useReducedMotion()

  useGSAP(() => {
    if (reduce || !ref.current || disabled) return
    const el = ref.current
    const xTo = gsap.quickTo(el, "x", { duration: 0.4, ease: "power3.out" })
    const yTo = gsap.quickTo(el, "y", { duration: 0.4, ease: "power3.out" })

    const handleMouseMove = (e: MouseEvent) => {
      const r = el.getBoundingClientRect()
      const x = e.clientX - r.left - r.width / 2
      const y = e.clientY - r.top - r.height / 2
      xTo(x * 0.3)
      yTo(y * 0.3)
    }
    const handleMouseLeave = () => {
      xTo(0)
      yTo(0)
    }

    el.addEventListener("mousemove", handleMouseMove)
    el.addEventListener("mouseleave", handleMouseLeave)
    return () => {
      el.removeEventListener("mousemove", handleMouseMove)
      el.removeEventListener("mouseleave", handleMouseLeave)
    }
  }, { dependencies: [disabled] })

  return (
    <Button
      ref={ref}
      onClick={onClick}
      disabled={disabled}
      size="lg"
      className="group relative h-14 overflow-hidden rounded-full px-10 text-base font-medium shadow-[0_0_40px_rgba(139,92,246,0.3)] transition-all hover:shadow-[0_0_60px_rgba(139,92,246,0.5)]"
    >
      <span className="relative z-10 flex items-center">
        {children}
      </span>
      <div className="absolute inset-0 z-0 bg-gradient-to-r from-primary/0 via-white/20 to-primary/0 opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-hover:animate-shimmer" />
    </Button>
  )
}

// 3D Tilt Card (Framer Motion + CSS)
function TiltCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const reduce = useReducedMotion()
  const [rotateX, setRotateX] = React.useState(0)
  const [rotateY, setRotateY] = React.useState(0)

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reduce) return
    const rect = e.currentTarget.getBoundingClientRect()
    const width = rect.width
    const height = rect.height
    const mouseX = e.clientX - rect.left
    const mouseY = e.clientY - rect.top
    const xPct = (mouseX / width - 0.5) * 20
    const yPct = (mouseY / height - 0.5) * -20
    setRotateX(yPct)
    setRotateY(xPct)
  }

  const handleMouseLeave = () => {
    setRotateX(0)
    setRotateY(0)
  }

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={{ rotateX, rotateY }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      style={{ transformStyle: "preserve-3d", perspective: "1000px" }}
      className={className}
    >
      <div style={{ transform: "translateZ(30px)" }}>
        {children}
      </div>
    </motion.div>
  )
}

/* ─────────────────────────────────────────────────────────
   MAIN PAGE
   ───────────────────────────────────────────────────────── */

export default function WelcomePage() {
  const router = useRouter()
  const [status, setStatus] = React.useState<"verifying" | "success" | "error">("verifying")
  const [errorMessage, setErrorMessage] = React.useState("")
  const [navigating, setNavigating] = React.useState(false)
  const supabase = React.useMemo(() => createClient(), [])

  React.useEffect(() => {
    const verifyPayment = async () => {
      const params = new URLSearchParams(window.location.search)
      const sessionId = params.get("session_id")

      if (!sessionId) {
        setStatus("error")
        setErrorMessage("No session ID found in the URL. Please contact support.")
        return
      }

      try {
        const res = await fetch("/api/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || "Failed to verify payment")
        
        // Epic Confetti
        const duration = 3 * 1000
        const animationEnd = Date.now() + duration
        const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 100 }

        const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min

        const interval: any = setInterval(function() {
          const timeLeft = animationEnd - Date.now()
          if (timeLeft <= 0) return clearInterval(interval)
          const particleCount = 50 * (timeLeft / duration)
          confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } })
          confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } })
        }, 250)

        setStatus("success")
      } catch (err: any) {
        setStatus("error")
        setErrorMessage(err.message)
      }
    }

    setTimeout(verifyPayment, 500)
  }, [])

  const goToDashboard = async () => {
    setNavigating(true)
    await supabase.auth.refreshSession()
    router.push("/duely")
    router.refresh()
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      {/* AMBIENT BACKGROUND */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <motion.div
          animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.5, 0.3] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -left-[20%] top-0 h-[80vh] w-[80vw] rounded-full bg-primary/20 blur-[120px]"
        />
        <motion.div
          animate={{ scale: [1, 1.2, 1], opacity: [0.2, 0.4, 0.2] }}
          transition={{ duration: 15, repeat: Infinity, ease: "easeInOut", delay: 2 }}
          className="absolute -right-[20%] top-[20%] h-[60vh] w-[60vw] rounded-full bg-blue-500/20 blur-[120px]"
        />
      </div>

      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-20 sm:px-6">
        <AnimatePresence mode="wait">
          
          {/* VERIFYING STATE */}
          {status === "verifying" && (
            <motion.div
              key="verifying"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, filter: "blur(10px)", scale: 1.1 }}
              className="flex flex-col items-center text-center"
            >
              <div className="relative mb-8 flex h-24 w-24 items-center justify-center">
                <motion.div 
                  animate={{ rotate: 360 }} 
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-0 rounded-full border-t-2 border-primary"
                />
                <motion.div 
                  animate={{ rotate: -360 }} 
                  transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-2 rounded-full border-b-2 border-primary/50"
                />
                <Sparkles className="h-8 w-8 text-primary animate-pulse" />
              </div>
              <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary mb-2">
                Securing License
              </p>
              <h2 className="text-2xl font-medium tracking-tight">Verifying your payment...</h2>
            </motion.div>
          )}

          {/* SUCCESS STATE */}
          {status === "success" && (
            <motion.div
              key="success"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="w-full max-w-5xl"
            >
              <div className="flex flex-col items-center text-center space-y-12">
                
                {/* HERO SECTION */}
                <div className="space-y-6">
                  <BlurFade delay={0.2}>
                    <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/10 ring-1 ring-emerald-500/30">
                      <CheckCircle2 className="h-10 w-10 text-emerald-500" />
                    </div>
                  </BlurFade>
                  
                  <div className="space-y-4">
                    <BlurFade delay={0.3}>
                      <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-primary">
                        Payment Confirmed
                      </p>
                    </BlurFade>
                    
                    <h1 className="text-[clamp(2.5rem,7vw,5rem)] font-normal leading-[1.05] tracking-tighter">
                      <SplitText text="Welcome to Duely." delay={0.5} />
                    </h1>
                    
                    <BlurFade delay={0.8}>
                      <p className="mx-auto max-w-lg text-lg leading-relaxed text-muted-foreground">
                        You now have <strong className="text-foreground">lifetime access</strong> to every feature we ship. 
                        No subscriptions, no renewals. Just pure payment recovery.
                      </p>
                    </BlurFade>
                  </div>
                </div>

                {/* BENTO GRID FEATURES */}
                <BlurFade delay={1.0} className="w-full">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 auto-rows-[180px]">
                    {FEATURES.map((f, i) => {
                      const Icon = f.icon
                      return (
                        <TiltCard key={f.title} className="h-full">
                          <div className="flex h-full flex-col justify-between rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl transition-colors hover:bg-white/10 dark:bg-black/20 dark:hover:bg-black/40">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/20 text-primary">
                              <Icon className="h-5 w-5" />
                            </div>
                            <div>
                              <h3 className="text-lg font-medium tracking-tight">{f.title}</h3>
                              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                            </div>
                          </div>
                        </TiltCard>
                      )
                    })}
                  </div>
                </BlurFade>

                {/* CTA SECTION */}
                <BlurFade delay={1.2} className="w-full max-w-md">
                  <div className="flex flex-col items-center gap-4">
                    <MagneticButton onClick={goToDashboard} disabled={navigating}>
                      {navigating ? (
                        <>
                          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                          Opening dashboard...
                        </>
                      ) : (
                        <>
                          Enter Dashboard <ArrowRight className="ml-2 h-5 w-5" />
                        </>
                      )}
                    </MagneticButton>
                    <p className="text-xs text-muted-foreground">
                      A receipt has been sent to your email.
                    </p>
                  </div>
                </BlurFade>

              </div>
            </motion.div>
          )}

          {/* ERROR STATE */}
          {status === "error" && (
            <motion.div
              key="error"
              initial={{ opacity: 0, scale: 0.9, x: 0 }}
              animate={{ 
                opacity: 1, 
                scale: 1,
                x: [0, -10, 10, -10, 10, 0] // Shake animation
              }}
              transition={{ duration: 0.5, x: { duration: 0.4 } }}
              className="max-w-md text-center"
            >
              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-destructive/10 ring-1 ring-destructive/30">
                <AlertCircle className="h-10 w-10 text-destructive" />
              </div>
              <h2 className="text-2xl font-medium tracking-tight text-destructive">
                Verification Failed
              </h2>
              <p className="mb-8 mt-4 rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-sm text-foreground/80">
                {errorMessage}
              </p>
              <Button
                onClick={() => router.push("/contact")}
                variant="outline"
                className="rounded-full"
              >
                Contact Support
              </Button>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  )
}