"use client"

// ═══════════════════════════════════════════════════════════════════════
//  DUELY DASHBOARD - app/duely/page.tsx  (route: /duely)
//
//  GSAP count-ups + staggers · framer tab/modal/toast motion ·
//  dark/light wipe toggle · Clients tab (no-Stripe tracking) ·
//  per-invoice settings · dropdown filters everywhere · shortcuts 1-5 / t
// ═══════════════════════════════════════════════════════════════════════

import * as React from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import type { User } from "@supabase/supabase-js"
import { gsap } from "gsap"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import {
  AlertTriangle, Ban, BarChart3, Check, CheckCheck, CheckCircle2, ChevronDown, Copy, Download,
  Eye, Info, Loader2, LogOut, Mail, MessageSquare, Moon, MoreHorizontal, MousePointerClick, Plug,
  Plus, RefreshCw, RotateCcw, Search, Settings, Sun, Trash2, Users, X,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  CHART_COLORS, CHART_COLORS_LIGHT, MOCK_CHART_DATA, MOCK_EMAIL_EVENTS, MOCK_INVOICES,
  MOCK_REPLIES, SEED_MANUAL, TRACKING_STATS, daysUntil, fmtDate, usd,
} from "@/lib/duely-data"
import type { Invoice, InvoiceStatus, ManualData, ManualInvoice } from "@/lib/duely-data"

const EASE = [0.16, 1, 0.3, 1] as const
const WIPE_EASE = "cubic-bezier(0.76, 0, 0.24, 1)"
const MANUAL_KEY = "duely-manual-v1"

const NAV = [
  { value: "connect", label: "Connect", icon: Plug },
  { value: "clients", label: "Clients", icon: Users },
  { value: "track", label: "Track", icon: Mail },
  { value: "respond", label: "Respond", icon: CheckCheck },
  { value: "decide", label: "Decide", icon: BarChart3 },
] as const

type ViewTransitionDocument = Document & {
  startViewTransition?: (cb: () => void) => { ready: Promise<void> }
}

interface ManualApi {
  markPaid: (id: string) => void
  voidInvoice: (id: string) => void
  reopenInvoice: (id: string) => void
  deleteInvoice: (id: string) => void
  updateInvoice: (id: string, patch: Partial<ManualInvoice>) => void
}

const uid = (prefix = "m") => `${prefix}${Math.random().toString(16).slice(2, 8)}`
const todayISO = () => new Date().toISOString().slice(0, 10)
const cloneSeed = (): ManualData => JSON.parse(JSON.stringify(SEED_MANUAL)) as ManualData

// ─────────────────────────────────────────────────────────────────────────
// MOTION HOOKS - GSAP count-up + GSAP stagger (reduced-motion aware)
// ─────────────────────────────────────────────────────────────────────────

function useCountUp(target: number, duration = 1.3): number {
  const reduce = useReducedMotion()
  const [display, setDisplay] = React.useState(0)
  React.useEffect(() => {
    if (reduce) {
      setDisplay(target)
      return
    }
    const proxy = { v: 0 }
    const tween = gsap.to(proxy, { v: target, duration, ease: "power2.out", onUpdate: () => setDisplay(proxy.v) })
    return () => { tween.kill() }
  }, [target, duration, reduce])
  return display
}

function Ticker({ value, format }: { value: number; format: (n: number) => string }) {
  const v = useCountUp(value)
  return <span className="tabular-nums">{format(v)}</span>
}

function useStagger() {
  const ref = React.useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  React.useEffect(() => {
    if (reduce || !ref.current) return
    const targets = gsap.utils.toArray<HTMLElement>("[data-stagger]", ref.current)
    if (!targets.length) return
    const tween = gsap.fromTo(
      targets,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.5, stagger: 0.05, ease: "power2.out", clearProps: "opacity,transform" }
    )
    return () => { tween.kill() }
  }, [reduce])
  return ref
}

// ─────────────────────────────────────────────────────────────────────────
// MINI PRIMITIVES - portal Menu + Modal (no nested buttons, hydration-safe)
// ─────────────────────────────────────────────────────────────────────────

type ToastType = "success" | "error" | "warning" | "info"
type Notify = (t: { type: ToastType; title: string; description?: string }) => void
interface ToastItem { id: number; type: ToastType; title: string; description?: string }

const TOAST_ICONS: Record<ToastType, LucideIcon> = {
  success: CheckCircle2, error: AlertTriangle, warning: AlertTriangle, info: Info,
}
const TOAST_COLORS: Record<ToastType, string> = {
  success: "text-emerald-500", error: "text-red-500", warning: "text-amber-500", info: "text-muted-foreground",
}

interface MenuItem {
  label: string
  icon?: LucideIcon
  danger?: boolean
  checked?: boolean
  disabled?: boolean
  onClick?: () => void
}
interface MenuSeparator { separator: true }
type MenuEntry = MenuItem | MenuSeparator

function Menu({ trigger, triggerClassName, items, align = "end", width = "w-44" }: {
  trigger: React.ReactNode
  triggerClassName?: string
  items: MenuEntry[]
  align?: "start" | "end"
  width?: string
}) {
  const [open, setOpen] = React.useState(false)
  const [pos, setPos] = React.useState<{ top: number; left?: number; right?: number }>({ top: 0 })
  const wrapRef = React.useRef<HTMLDivElement>(null)
  const panelRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (wrapRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false) }
    const onMove = () => setOpen(false)
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    window.addEventListener("scroll", onMove, true)
    window.addEventListener("resize", onMove)
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("keydown", onKey)
      window.removeEventListener("scroll", onMove, true)
      window.removeEventListener("resize", onMove)
    }
  }, [open])

  const toggle = () => {
    if (!open) {
      const r = wrapRef.current?.getBoundingClientRect()
      if (r) {
        const top = Math.min(r.bottom + 6, window.innerHeight - 260)
        setPos(align === "end" ? { top, right: window.innerWidth - r.right } : { top, left: r.left })
      }
    }
    setOpen((o) => !o)
  }

  return (
    <div ref={wrapRef} className="relative inline-block">
      <button type="button" onClick={toggle} aria-haspopup="menu" aria-expanded={open} className={triggerClassName}>
        {trigger}
      </button>
      {open &&
        createPortal(
          <motion.div
            ref={panelRef}
            role="menu"
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            style={pos.left !== undefined ? { top: pos.top, left: pos.left } : { top: pos.top, right: pos.right }}
            className={`fixed z-50 ${width} rounded-lg border border-border/60 bg-popover p-1 shadow-xl ${align === "end" ? "origin-top-right" : "origin-top-left"}`}
          >
            {items.map((entry, i) =>
              "separator" in entry ? (
                <div key={i} className="my-1 h-px bg-border/60" />
              ) : entry.disabled ? (
                <div key={i} className="max-w-full truncate px-2 py-1.5 text-xs text-muted-foreground">{entry.label}</div>
              ) : (
                <button
                  key={i}
                  type="button"
                  role="menuitem"
                  onClick={() => { entry.onClick?.(); setOpen(false) }}
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none transition-colors ${
                    entry.danger ? "text-red-500 hover:bg-red-500/10" : "text-foreground hover:bg-accent hover:text-accent-foreground"
                  }`}
                >
                  {entry.icon ? <entry.icon className="size-4 shrink-0" /> : null}
                  <span className="flex-1 truncate">{entry.label}</span>
                  {entry.checked ? <Check className="size-4 shrink-0 text-muted-foreground" /> : null}
                </button>
              )
            )}
          </motion.div>,
          document.body
        )}
    </div>
  )
}

function Modal({ open, onClose, title, description, children, footer }: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children?: React.ReactNode
  footer?: React.ReactNode
}) {
  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
    document.addEventListener("keydown", onKey)
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = ""
    }
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 24 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-xl border border-border/60 bg-card p-6 shadow-2xl"
          >
            <button type="button" onClick={onClose} aria-label="Close" className="absolute top-4 right-4 text-muted-foreground transition-colors hover:text-foreground">
              <X className="size-4" />
            </button>
            <h3 className="pr-8 text-lg font-semibold tracking-tight">{title}</h3>
            {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
            <div className="mt-4 space-y-4">{children}</div>
            {footer ? <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div> : null}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  )
}

// ─────────────────────────────────────────────────────────────────────────
// THE PAGE
// ─────────────────────────────────────────────────────────────────────────

export default function DuelyPage() {
  const router = useRouter()
  const supabase = React.useMemo(() => createClient(), [])
  const reduce = useReducedMotion()

  const [user, setUser] = React.useState<User | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [syncing, setSyncing] = React.useState(false)
  const [loggingOut, setLoggingOut] = React.useState(false)
  const [logoutOpen, setLogoutOpen] = React.useState(false)
  const [tab, setTab] = React.useState("connect")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [toasts, setToasts] = React.useState<ToastItem[]>([])

  const [mounted, setMounted] = React.useState(false)
  const [isDark, setIsDark] = React.useState(true)

  const [manual, setManual] = React.useState<ManualData>(cloneSeed)
  const [hydrated, setHydrated] = React.useState(false)

  const notify = React.useCallback<Notify>((t) => {
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev.slice(-2), { ...t, id }])
    window.setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 4200)
  }, [])

  React.useEffect(() => {
    let alive = true
    ;(async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!alive) return
      if (!user) return router.push("/login")
      if (user.user_metadata?.hasDuelyAccess !== true) return router.push("/pricing")
      setUser(user)
      setLoading(false)
    })()
    return () => { alive = false }
  }, [supabase, router])

  React.useEffect(() => {
    setMounted(true)
    setIsDark(document.documentElement.classList.contains("dark"))
    const mq = window.matchMedia("(prefers-color-scheme: dark)")
    const onChange = (e: MediaQueryListEvent) => {
      try { if (localStorage.getItem("theme")) return } catch {}
      setIsDark(e.matches)
      document.documentElement.classList.toggle("dark", e.matches)
    }
    mq.addEventListener("change", onChange)
    return () => mq.removeEventListener("change", onChange)
  }, [])

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(MANUAL_KEY)
      if (raw) setManual(JSON.parse(raw) as ManualData)
    } catch {}
    setHydrated(true)
  }, [])
  React.useEffect(() => {
    if (!hydrated) return
    try { localStorage.setItem(MANUAL_KEY, JSON.stringify(manual)) } catch {}
  }, [manual, hydrated])

  const toggleTheme = React.useCallback(() => {
    const next = !isDark
    const apply = () => {
      setIsDark(next)
      document.documentElement.classList.toggle("dark", next)
      try { localStorage.setItem("theme", next ? "dark" : "light") } catch {}
    }
    const doc = document as ViewTransitionDocument
    if (!doc.startViewTransition || reduce) {
      apply()
      return
    }
    doc.startViewTransition(apply).ready
      .then(() => {
        document.documentElement.animate(
          { clipPath: ["inset(0 100% 0 0)", "inset(0 0 0 0)"] },
          { duration: 700, easing: WIPE_EASE, pseudoElement: "::view-transition-new(root)" }
        )
      })
      .catch(() => {})
  }, [isDark, reduce])

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return
      const n = Number(e.key)
      if (n >= 1 && n <= NAV.length) { setTab(NAV[n - 1].value); return }
      if (e.key === "/") {
        e.preventDefault()
        setTab("connect")
        window.setTimeout(() => document.getElementById("global-search")?.focus(), 60)
        return
      }
      if (e.key === "t" || e.key === "T") toggleTheme()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [toggleTheme])

  React.useEffect(() => {
    if (loading || reduce) return
    const items = gsap.utils.toArray<HTMLElement>("[data-nav-item]")
    if (!items.length) return
    const tween = gsap.fromTo(
      items,
      { opacity: 0, x: -12 },
      { opacity: 1, x: 0, duration: 0.45, stagger: 0.06, ease: "power2.out", clearProps: "all" }
    )
    return () => { tween.kill() }
  }, [loading, reduce])

  // ── Manual store mutators ──
  const addClient = (name: string, email: string, notes?: string) =>
    setManual((m) => ({
      ...m,
      clients: [...m.clients, { id: uid("mc-"), name, email, notes: notes || undefined, created_at: todayISO() }],
    }))
  const deleteClient = (id: string) =>
    setManual((m) => ({
      clients: m.clients.filter((c) => c.id !== id),
      invoices: m.invoices.filter((i) => i.client_id !== id),
    }))
  const addInvoice = (clientId: string, amount: number, dueAt: string, notes?: string) =>
    setManual((m) => ({
      ...m,
      invoices: [...m.invoices, {
        id: uid(), client_id: clientId, amount, status: "open", issue_at: todayISO(),
        due_at: dueAt, paid_at: null, notes: notes || undefined, reminders_on: true, reminder_days: 7,
      }],
    }))
  const updateInvoice = (id: string, patch: Partial<ManualInvoice>) =>
    setManual((m) => ({
      ...m,
      invoices: m.invoices.map((i) => {
        if (i.id !== id) return i
        const next = { ...i, ...patch }
        if (patch.status === "paid" && i.status !== "paid") next.paid_at = new Date().toISOString()
        else if (patch.status && patch.status !== "paid") next.paid_at = null
        return next
      }),
    }))
  const markPaid = (id: string) => updateInvoice(id, { status: "paid" })
  const voidInvoice = (id: string) => updateInvoice(id, { status: "void" })
  const reopenInvoice = (id: string) => updateInvoice(id, { status: "open" })
  const deleteInvoice = (id: string) =>
    setManual((m) => ({ ...m, invoices: m.invoices.filter((i) => i.id !== id) }))
  const resetDemo = () => {
    try { localStorage.removeItem(MANUAL_KEY) } catch {}
    setManual(cloneSeed())
    notify({ type: "info", title: "Demo data reset", description: "Manual clients restored to seed." })
  }

  const manualApi: ManualApi = { markPaid, voidInvoice, reopenInvoice, deleteInvoice, updateInvoice }

  // ── Merged ledger: mock + manual, manual flows everywhere ──
  const allInvoices = React.useMemo<Invoice[]>(() => {
    const clientById = new Map(manual.clients.map((c) => [c.id, c]))
    const manualAsInvoices: Invoice[] = manual.invoices.map((mi) => {
      const client = clientById.get(mi.client_id)
      const until = daysUntil(mi.due_at)
      const status: InvoiceStatus =
        mi.status === "paid" ? "paid" : mi.status === "void" ? "void" : until < 0 ? "overdue" : "open"
      const daysToPay =
        mi.status === "paid" && mi.paid_at
          ? Math.max(0, Math.round((new Date(mi.paid_at).getTime() - new Date(`${mi.issue_at}T00:00:00Z`).getTime()) / 86400000))
          : undefined
      return {
        id: mi.id,
        client_name: client?.name ?? "Unknown",
        client_email: client?.email ?? "",
        amount: mi.amount,
        status,
        source: "manual",
        created_at: mi.issue_at,
        due_at: mi.due_at,
        paid_at: mi.paid_at ?? undefined,
        days_until_due: mi.status === "paid" || mi.status === "void" ? undefined : until,
        days_to_pay: daysToPay,
      }
    })
    return [...MOCK_INVOICES, ...manualAsInvoices]
  }, [manual])

  const handleSync = async () => {
    setSyncing(true)
    try {
      const res = await fetch("/api/duely/sync", { method: "POST" })
      const json = await res.json()
      if (!res.ok || json.error) throw new Error(json.error ?? `Sync failed (${res.status})`)
      notify({ type: "success", title: "Stripe sync complete", description: `${json.count ?? 0} invoices pulled.` })
    } catch (err) {
      notify({ type: "error", title: "Sync failed", description: err instanceof Error ? err.message : "Unknown error" })
    } finally {
      setSyncing(false)
    }
  }

  const handleLogout = async () => {
    setLoggingOut(true)
    await supabase.auth.signOut()
    router.push("/")
  }

  const fullName =
    (user?.user_metadata?.full_name as string) ||
    (user?.user_metadata?.first_name as string) ||
    user?.email?.split("@")[0] ||
    "User"
  const initials = fullName.substring(0, 2).toUpperCase()
  const avatarUrl =
    (user?.user_metadata?.avatar_url as string) || (user?.user_metadata?.picture as string) || undefined

  if (loading) {
    return (
      <div className="flex min-h-dvh w-full items-center justify-center bg-background">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="min-h-dvh w-full bg-background font-sans text-foreground">
      {/* ── Header ── */}
      <header className="sticky top-0 z-30 h-16 border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-full max-w-[1600px] items-center gap-2 px-4 md:gap-3 md:px-6">
          <div className="flex shrink-0 items-center gap-3">
            <div className="grid size-8 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-foreground shadow-sm">D</div>
            <h1 className="hidden text-sm font-semibold tracking-tight sm:block">Duely Workspace</h1>
          </div>

          {tab === "connect" && (
            <div className="relative mx-auto hidden w-full max-w-md md:block">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="global-search"
                placeholder="Search invoices, clients..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 rounded-full border-border/60 bg-muted/50 pl-9 text-sm focus-visible:ring-ring/50"
              />
            </div>
          )}

          <div className="ml-auto flex items-center gap-2">
            <Button type="button" variant="ghost" size="icon" onClick={toggleTheme}
              aria-label={isDark ? "Switch to light" : "Switch to dark"} className="h-9 w-9 rounded-full">
              {mounted ? (
                <AnimatePresence mode="wait" initial={false}>
                  {isDark ? (
                    <motion.span key="sun" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
                      <Sun className="size-4" />
                    </motion.span>
                  ) : (
                    <motion.span key="moon" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
                      <Moon className="size-4" />
                    </motion.span>
                  )}
                </AnimatePresence>
              ) : (
                <Sun className="size-4 opacity-0" />
              )}
            </Button>

            <Button variant="outline" onClick={handleSync} disabled={syncing} className="h-9 rounded-full px-3 text-xs font-medium md:px-4">
              <RefreshCw className={`size-3.5 sm:mr-2 ${syncing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">{syncing ? "Syncing..." : "Sync Stripe"}</span>
            </Button>

            <Menu
              width="w-56"
              trigger={
                <Avatar className="size-9 border border-border/60">
                  {avatarUrl ? <AvatarImage src={avatarUrl} alt={fullName} /> : null}
                  <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">{initials}</AvatarFallback>
                </Avatar>
              }
              triggerClassName="grid size-9 place-items-center rounded-full border border-border/60"
              items={[
                { label: fullName, disabled: true },
                { label: user?.email ?? "", disabled: true },
                { separator: true },
                { label: "Account settings", icon: Settings, onClick: () => router.push("/settings") },
                { label: "Log out", icon: LogOut, danger: true, onClick: () => setLogoutOpen(true) },
              ]}
            />
          </div>
        </div>
      </header>

      {/* ── Shell ── */}
      <div className="mx-auto flex w-full max-w-[1600px] flex-col md:flex-row">
        <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-60 shrink-0 flex-col border-r border-border/60 p-4 md:flex">
          <p className="mb-3 px-3 text-left text-xs font-semibold tracking-wider text-muted-foreground uppercase">Features</p>
          <nav className="space-y-1">
            {NAV.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                data-nav-item
                onClick={() => setTab(value)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  tab === value ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                }`}
              >
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </nav>
          <div className="mt-auto space-y-3">
            <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
              <div className="mb-2 flex items-center gap-2">
                <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
                <p className="text-xs font-medium">System healthy</p>
              </div>
              <p className="text-[11px] text-muted-foreground">Stripe connected. Manual tracker active.</p>
            </div>
            <p className="px-1 text-[10px] leading-relaxed text-muted-foreground">
              Keys: 1-5 tabs / / search / t theme
            </p>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 pt-6 pb-28 md:px-8 md:pb-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: reduce ? 0 : 0.26, ease: "easeOut" }}
            >
              {tab === "connect" && (
                <ConnectView
                  invoices={allInvoices}
                  manualData={manual}
                  manualApi={manualApi}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  notify={notify}
                />
              )}
              {tab === "clients" && (
                <ClientsView
                  data={manual}
                  manualApi={manualApi}
                  onAddClient={addClient}
                  onDeleteClient={deleteClient}
                  onAddInvoice={addInvoice}
                  onReset={resetDemo}
                  notify={notify}
                />
              )}
              {tab === "track" && <TrackView />}
              {tab === "respond" && <RespondView notify={notify} />}
              {tab === "decide" && <DecideView invoices={allInvoices} dark={isDark} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* ── Mobile bottom nav ── */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="grid h-16 grid-cols-5">
          {NAV.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              data-nav-item
              onClick={() => setTab(value)}
              className={`flex h-full flex-col items-center justify-center gap-1 text-[9px] font-medium transition-colors ${
                tab === value ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              <Icon className="size-5" /> {label}
            </button>
          ))}
        </div>
      </nav>

      {/* ── Toasts ── */}
      <div className="pointer-events-none fixed right-4 bottom-24 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 md:bottom-6">
        <AnimatePresence initial={false}>
          {toasts.map((t) => {
            const Icon = TOAST_ICONS[t.type]
            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, x: 32 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 32 }}
                transition={{ duration: 0.25, ease: EASE }}
                className="pointer-events-auto flex items-start gap-3 rounded-xl border border-border/60 bg-popover/95 p-3.5 shadow-lg backdrop-blur"
              >
                <Icon className={`mt-0.5 size-4 shrink-0 ${TOAST_COLORS[t.type]}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{t.title}</p>
                  {t.description ? <p className="mt-0.5 text-xs text-muted-foreground">{t.description}</p> : null}
                </div>
                <button type="button" aria-label="Dismiss" onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))} className="text-muted-foreground transition-colors hover:text-foreground">
                  <X className="size-3.5" />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>

      <Modal
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        title="Log out of Duely?"
        description="You will need to log in again."
        footer={
          <>
            <Button variant="outline" onClick={() => setLogoutOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleLogout} disabled={loggingOut}>
              {loggingOut ? <Loader2 className="size-4 animate-spin" /> : "Log out"}
            </Button>
          </>
        }
      />
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────
// CONNECT - full ledger with dropdown filters, detail + settings modals
// ─────────────────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<InvoiceStatus, string> = {
  paid: "border-emerald-500/30 bg-emerald-500/10 text-emerald-500",
  open: "border-amber-500/30 bg-amber-500/10 text-amber-500",
  overdue: "border-red-500/30 bg-red-500/10 text-red-500",
  void: "border-border bg-muted text-muted-foreground",
}

const EVENT_META: Record<string, { icon: LucideIcon; className: string; label: string }> = {
  sent: { icon: Mail, className: "text-muted-foreground", label: "Reminder sent" },
  opened: { icon: Eye, className: "text-emerald-500", label: "Opened" },
  clicked: { icon: MousePointerClick, className: "text-sky-500", label: "Pay link clicked" },
  replied: { icon: MessageSquare, className: "text-violet-500", label: "Replied" },
  paid: { icon: CheckCircle2, className: "text-emerald-500", label: "Paid" },
  bounced: { icon: AlertTriangle, className: "text-red-500", label: "Bounced" },
}

type SortKey = "due" | "amount" | "client" | "created"

function ConnectView({ invoices, manualData, manualApi, searchQuery, onSearchChange, notify }: {
  invoices: Invoice[]
  manualData: ManualData
  manualApi: ManualApi
  searchQuery: string
  onSearchChange: (v: string) => void
  notify: Notify
}) {
  const [status, setStatus] = React.useState<"all" | InvoiceStatus>("all")
  const [source, setSource] = React.useState<"all" | Invoice["source"]>("all")
  const [sort, setSort] = React.useState<SortKey>("due")
  const [detail, setDetail] = React.useState<Invoice | null>(null)
  const [settingsFor, setSettingsFor] = React.useState<ManualInvoice | null>(null)
  const staggerRef = useStagger()

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return invoices.filter((inv) => {
      const matchesSearch = !q ||
        inv.client_name.toLowerCase().includes(q) ||
        inv.client_email.toLowerCase().includes(q) ||
        inv.id.toLowerCase().includes(q)
      const matchesStatus = status === "all" || inv.status === status
      const matchesSource = source === "all" || inv.source === source
      return matchesSearch && matchesStatus && matchesSource
    })
  }, [invoices, searchQuery, status, source])

  const sorted = React.useMemo(() => {
    const arr = [...filtered]
    switch (sort) {
      case "amount": arr.sort((a, b) => b.amount - a.amount); break
      case "client": arr.sort((a, b) => a.client_name.localeCompare(b.client_name)); break
      case "created": arr.sort((a, b) => b.created_at.localeCompare(a.created_at)); break
      default: arr.sort((a, b) => (a.due_at ?? "").localeCompare(b.due_at ?? "")); break
    }
    return arr
  }, [filtered, sort])

  const exportCSV = () => {
    if (filtered.length === 0) {
      notify({ type: "warning", title: "Nothing to export", description: "No invoices match the current filters." })
      return
    }
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
    const header = ["Invoice", "Client", "Email", "Amount (USD)", "Status", "Source", "Created", "Due"].map(esc).join(",")
    const rows = filtered.map((i) =>
      [`INV-${i.id.slice(0, 4).toUpperCase()}`, i.client_name, i.client_email, (i.amount / 100).toFixed(2), i.status, i.source, i.created_at, i.due_at].map(esc).join(",")
    )
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `duely-invoices-${todayISO()}.csv`
    a.click()
    URL.revokeObjectURL(url)
    notify({ type: "success", title: "CSV exported", description: `${filtered.length} invoices downloaded.` })
  }

  const copyLink = async (ref: string) => {
    try {
      await navigator.clipboard.writeText(`https://pay.duely.app/${ref}`)
      notify({ type: "success", title: "Link copied", description: `Payment link for ${ref} is on your clipboard.` })
    } catch {
      notify({ type: "error", title: "Copy failed", description: "Clipboard unavailable in this context." })
    }
  }

  const rowMenu = (inv: Invoice, ref: string): MenuEntry[] => {
    const entries: MenuEntry[] = [{ label: "View details", icon: Eye, onClick: () => setDetail(inv) }]
    if (inv.status !== "paid" && inv.status !== "void") {
      entries.push({ label: "Send reminder now", icon: Mail, onClick: () => notify({ type: "info", title: "Reminder queued", description: `${ref} reminder scheduled for ${inv.client_name}.` }) })
    }
    entries.push({ label: "Copy pay link", icon: Copy, onClick: () => copyLink(ref) })
    if (inv.source === "manual") {
      const mi = manualData.invoices.find((x) => x.id === inv.id)
      entries.push({ separator: true })
      if (mi && mi.status === "open") {
        entries.push({
          label: "Mark as paid", icon: CheckCircle2,
          onClick: () => { manualApi.markPaid(inv.id); notify({ type: "success", title: "Invoice paid", description: `${inv.client_name} - ${usd(inv.amount)} marked collected.` }) },
        })
      }
      entries.push({
        label: mi?.status === "void" ? "Reopen invoice" : "Void invoice", icon: Ban,
        onClick: () => {
          if (mi?.status === "void") { manualApi.reopenInvoice(inv.id); notify({ type: "info", title: "Invoice reopened", description: `${ref} is back in the outstanding ledger.` }) }
          else { manualApi.voidInvoice(inv.id); notify({ type: "warning", title: "Invoice voided", description: `${ref} no longer counts toward outstanding.` }) }
        },
      })
      entries.push({ label: "Invoice settings", icon: Settings, onClick: () => setSettingsFor(mi ?? null) })
      entries.push({ separator: true })
      entries.push({
        label: "Delete invoice", icon: Trash2, danger: true,
        onClick: () => { manualApi.deleteInvoice(inv.id); notify({ type: "warning", title: "Invoice deleted", description: `${ref} removed from the ledger.` }) },
      })
    }
    return entries
  }

  const statusLabel = status === "all" ? "All statuses" : status === "open" ? "Outstanding" : status.charAt(0).toUpperCase() + status.slice(1)
  const sourceLabel = source === "all" ? "All sources" : source.charAt(0).toUpperCase() + source.slice(1)
  const sortLabels: Record<SortKey, string> = { due: "Due date", amount: "Amount (high to low)", client: "Client (A to Z)", created: "Newest first" }

  const detailRef = detail ? `INV-${detail.id.slice(0, 4).toUpperCase()}` : ""
  const detailEvents = detail ? MOCK_EMAIL_EVENTS.filter((e) => e.invoice_ref === detailRef) : []

  return (
    <div ref={staggerRef} className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Connect</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Every invoice in one ledger - Stripe, PayPal, WooCommerce and manually tracked clients.
          </p>
        </div>
        <Button variant="outline" onClick={exportCSV} className="h-9 w-full sm:w-auto">
          <Download className="size-4" /> Export CSV
        </Button>
      </div>

      <Card className="overflow-hidden shadow-sm">
        <div className="flex flex-col gap-3 border-b border-border/60 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-xs">
            <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search invoices..." value={searchQuery} onChange={(e) => onSearchChange(e.target.value)} className="h-9 pl-9" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Menu
              align="start"
              width="w-40"
              items={[
                { label: "All statuses", checked: status === "all", onClick: () => setStatus("all") },
                { label: "Outstanding", checked: status === "open", onClick: () => setStatus("open") },
                { label: "Paid", checked: status === "paid", onClick: () => setStatus("paid") },
                { label: "Overdue", checked: status === "overdue", onClick: () => setStatus("overdue") },
                { label: "Void", checked: status === "void", onClick: () => setStatus("void") },
              ]}
              trigger={<><span>{statusLabel}</span><ChevronDown className="size-3.5 opacity-50" /></>}
              triggerClassName="inline-flex h-9 items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-sm text-muted-foreground hover:text-foreground"
            />
            <Menu
              align="start"
              width="w-40"
              items={[
                { label: "All sources", checked: source === "all", onClick: () => setSource("all") },
                { label: "Stripe", checked: source === "stripe", onClick: () => setSource("stripe") },
                { label: "PayPal", checked: source === "paypal", onClick: () => setSource("paypal") },
                { label: "WooCommerce", checked: source === "woocommerce", onClick: () => setSource("woocommerce") },
                { label: "Manual", checked: source === "manual", onClick: () => setSource("manual") },
              ]}
              trigger={<><span>{sourceLabel}</span><ChevronDown className="size-3.5 opacity-50" /></>}
              triggerClassName="inline-flex h-9 items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-sm text-muted-foreground hover:text-foreground"
            />
            <Menu
              align="start"
              width="w-48"
              items={(Object.keys(sortLabels) as SortKey[]).map((k) => ({
                label: sortLabels[k], checked: sort === k, onClick: () => setSort(k),
              }))}
              trigger={<><span className="hidden sm:inline">Sort: {sortLabels[sort]}</span><ChevronDown className="size-3.5 opacity-50" /></>}
              triggerClassName="inline-flex h-9 items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-sm text-muted-foreground hover:text-foreground"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table className="min-w-[640px]">
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Client</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden lg:table-cell">Due</TableHead>
                <TableHead className="w-10 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center text-sm text-muted-foreground">
                    No invoices match your filters.
                  </TableCell>
                </TableRow>
              ) : (
                sorted.map((inv) => {
                  const ref = `INV-${inv.id.slice(0, 4).toUpperCase()}`
                  return (
                    <TableRow key={inv.id} data-stagger className="hover:bg-muted/40">
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {ref}
                        <span className="ml-2 rounded bg-muted px-1 py-0.5 text-[9px] uppercase">{inv.source}</span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="hidden size-8 sm:flex">
                            <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">{inv.client_name.charAt(0)}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="text-sm font-medium">{inv.client_name}</p>
                            <p className="truncate text-xs text-muted-foreground">{inv.client_email || "-"}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-sm font-medium tabular-nums">{usd(inv.amount)}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={STATUS_STYLES[inv.status]}>{inv.status.toUpperCase()}</Badge>
                      </TableCell>
                      <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">{fmtDate(inv.due_at)}</TableCell>
                      <TableCell className="text-right">
                        <Menu
                          width="w-48"
                          trigger={<MoreHorizontal className="size-4" />}
                          triggerClassName="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                          items={rowMenu(inv, ref)}
                        />
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border/60 px-4 py-3">
          <p className="text-xs text-muted-foreground">Showing {sorted.length} of {invoices.length} invoices</p>
          <Badge variant="outline" className="text-[10px] font-normal text-muted-foreground">Live ledger</Badge>
        </div>
      </Card>

      {/* Invoice detail modal */}
      <Modal
        open={detail !== null}
        onClose={() => setDetail(null)}
        title={detailRef}
        description={detail?.client_name}
      >
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><p className="text-xs text-muted-foreground">Amount</p><p className="font-semibold tabular-nums">{usd(detail.amount)}</p></div>
              <div><p className="text-xs text-muted-foreground">Status</p><Badge variant="outline" className={STATUS_STYLES[detail.status]}>{detail.status.toUpperCase()}</Badge></div>
              <div><p className="text-xs text-muted-foreground">Source</p><p className="capitalize">{detail.source}</p></div>
              <div><p className="text-xs text-muted-foreground">Client email</p><p className="truncate">{detail.client_email || "-"}</p></div>
              <div><p className="text-xs text-muted-foreground">Created</p><p>{fmtDate(detail.created_at)}</p></div>
              <div><p className="text-xs text-muted-foreground">Due</p><p>{fmtDate(detail.due_at)}</p></div>
              {detail.days_to_pay !== undefined && (
                <div><p className="text-xs text-muted-foreground">Days to pay</p><p className="tabular-nums">{detail.days_to_pay}</p></div>
              )}
              {detail.days_until_due !== undefined && (
                <div><p className="text-xs text-muted-foreground">Days until due</p><p className={`tabular-nums ${detail.days_until_due < 0 ? "text-red-500" : ""}`}>{detail.days_until_due}</p></div>
              )}
            </div>

            {detailEvents.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Email timeline</p>
                <div className="space-y-1.5">
                  {detailEvents.map((ev) => {
                    const meta = EVENT_META[ev.type]
                    return (
                      <div key={ev.id} className="flex items-center gap-2.5 rounded-lg bg-muted/30 px-3 py-2 text-xs">
                        <meta.icon className={`size-3.5 shrink-0 ${meta.className}`} />
                        <span className="flex-1">{meta.label}</span>
                        <span className="text-muted-foreground">{ev.time_ago}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <InvoiceSettingsModal
        invoice={settingsFor}
        onClose={() => setSettingsFor(null)}
        onSave={(patch) => {
          if (!settingsFor) return
          manualApi.updateInvoice(settingsFor.id, patch)
          notify({ type: "success", title: "Invoice updated", description: "Settings applied across the ledger." })
        }}
      />
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────
// INVOICE SETTINGS MODAL - every option for one manual invoice
// ─────────────────────────────────────────────────────────────────────────

function InvoiceSettingsModal({ invoice, onClose, onSave }: {
  invoice: ManualInvoice | null
  onClose: () => void
  onSave: (patch: Partial<ManualInvoice>) => void
}) {
  const [amount, setAmount] = React.useState("")
  const [due, setDue] = React.useState("")
  const [notes, setNotes] = React.useState("")
  const [status, setStatus] = React.useState<"open" | "paid" | "void">("open")
  const [remindersOn, setRemindersOn] = React.useState(true)
  const [reminderDays, setReminderDays] = React.useState("7")

  React.useEffect(() => {
    if (!invoice) return
    setAmount((invoice.amount / 100).toFixed(2))
    setDue(invoice.due_at.slice(0, 10))
    setNotes(invoice.notes ?? "")
    setStatus(invoice.status)
    setRemindersOn(invoice.reminders_on !== false)
    setReminderDays(String(invoice.reminder_days ?? 7))
  }, [invoice])

  const valid = Number(amount) > 0 && due !== ""

  const save = () => {
    if (!invoice || !valid) return
    onSave({
      amount: Math.round(Number(amount) * 100),
      due_at: due,
      notes: notes.trim() || undefined,
      status,
      reminders_on: remindersOn,
      reminder_days: Math.max(1, Number(reminderDays) || 7),
    })
    onClose()
  }

  return (
    <Modal
      open={invoice !== null}
      onClose={onClose}
      title="Invoice settings"
      description="Every option for this invoice. Changes apply across Connect, Clients and Decide."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={!valid}>Save changes</Button>
        </>
      }
    >
      <div>
        <Label htmlFor="inv-amount">Amount (USD)</Label>
        <Input id="inv-amount" type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1250.00" />
      </div>

      <div>
        <Label htmlFor="inv-due">Due date</Label>
        <Input id="inv-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      </div>

      <div>
        <Label>Status</Label>
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-border/60 bg-muted/30 p-1">
          {(["open", "paid", "void"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={`h-8 rounded-md text-xs font-medium capitalize transition-colors ${status === s ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between rounded-lg border border-border/60 p-3">
        <div>
          <p className="text-sm font-medium">Reminder emails</p>
          <p className="text-xs text-muted-foreground">Automatic nudges while unpaid.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={remindersOn}
          onClick={() => setRemindersOn(!remindersOn)}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${remindersOn ? "bg-emerald-500" : "bg-muted-foreground/30"}`}
        >
          <span className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform ${remindersOn ? "translate-x-5" : ""}`} />
        </button>
      </div>

      {remindersOn && (
        <div>
          <Label htmlFor="inv-cadence">Reminder cadence (days between nudges)</Label>
          <Input id="inv-cadence" type="number" min={1} value={reminderDays} onChange={(e) => setReminderDays(e.target.value)} />
        </div>
      )}

      <div>
        <Label htmlFor="inv-notes">Notes (internal)</Label>
        <textarea
          id="inv-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Anything you want to remember about this invoice."
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        />
      </div>
    </Modal>
  )
}

// ─────────────────────────────────────────────────────────────────────────
// CLIENTS - no-Stripe tracking, full invoice management
// ─────────────────────────────────────────────────────────────────────────

function ClientsView({ data, manualApi, onAddClient, onDeleteClient, onAddInvoice, onReset, notify }: {
  data: ManualData
  manualApi: ManualApi
  onAddClient: (name: string, email: string, notes?: string) => void
  onDeleteClient: (id: string) => void
  onAddInvoice: (clientId: string, amount: number, dueAt: string, notes?: string) => void
  onReset: () => void
  notify: Notify
}) {
  const staggerRef = useStagger()
  const [clientOpen, setClientOpen] = React.useState(false)
  const [cForm, setCForm] = React.useState({ name: "", email: "", notes: "" })
  const [invoiceTarget, setInvoiceTarget] = React.useState<string | null>(null)
  const [iForm, setIForm] = React.useState({ amount: "", due: "", notes: "" })
  const [settingsFor, setSettingsFor] = React.useState<ManualInvoice | null>(null)

  const active = data.invoices.filter((i) => i.status === "open")
  const stats = {
    clients: data.clients.length,
    outstanding: active.reduce((s, i) => s + i.amount, 0),
    collected: data.invoices.filter((i) => i.status === "paid").reduce((s, i) => s + i.amount, 0),
    overdue: active.filter((i) => daysUntil(i.due_at) < 0).length,
  }

  const clientFormValid = cForm.name.trim() !== "" && cForm.email.trim() !== ""
  const invoiceFormValid = Number(iForm.amount) > 0 && iForm.due !== ""

  const submitClient = () => {
    onAddClient(cForm.name.trim(), cForm.email.trim(), cForm.notes.trim() || undefined)
    setCForm({ name: "", email: "", notes: "" })
    setClientOpen(false)
    notify({ type: "success", title: "Client added", description: "Track them with or without Stripe." })
  }

  const submitInvoice = () => {
    if (!invoiceTarget || !invoiceFormValid) return
    onAddInvoice(invoiceTarget, Math.round(Number(iForm.amount) * 100), iForm.due, iForm.notes.trim() || undefined)
    setInvoiceTarget(null)
    setIForm({ amount: "", due: "", notes: "" })
    notify({ type: "success", title: "Invoice created", description: "It now appears in Connect and Decide." })
  }

  const strip = [
    { label: "Clients", node: <Ticker value={stats.clients} format={(n) => String(Math.round(n))} />, tone: "" },
    { label: "Outstanding", node: <Ticker value={stats.outstanding} format={usd} />, tone: "text-amber-500" },
    { label: "Collected", node: <Ticker value={stats.collected} format={usd} />, tone: "text-emerald-500" },
    { label: "Overdue", node: <Ticker value={stats.overdue} format={(n) => String(Math.round(n))} />, tone: stats.overdue > 0 ? "text-red-500" : "" },
  ]

  return (
    <div ref={staggerRef} className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Clients</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Track anyone&apos;s invoices - Stripe optional. Everything here feeds Connect, Decide and reminders.
          </p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Button variant="ghost" onClick={onReset} className="h-9 flex-1 sm:flex-none">
            <RotateCcw className="size-4" /> Reset
          </Button>
          <Button onClick={() => setClientOpen(true)} className="h-9 flex-1 sm:flex-none">
            <Plus className="size-4" /> Add client
          </Button>
        </div>
      </div>

      <div data-stagger className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {strip.map((s) => (
          <div key={s.label} className="rounded-xl border border-border/60 bg-card p-3 transition-transform hover:-translate-y-0.5">
            <p className="text-[10px] font-medium tracking-wider text-muted-foreground uppercase">{s.label}</p>
            <p className={`mt-0.5 text-lg font-bold tabular-nums ${s.tone}`}>{s.node}</p>
          </div>
        ))}
      </div>

      {data.clients.length === 0 ? (
        <Card className="shadow-sm">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <Users className="size-8 text-muted-foreground" />
            <p className="text-sm font-medium">No clients yet</p>
            <p className="max-w-sm text-xs text-muted-foreground">Add your first client and start tracking invoices manually - no Stripe required.</p>
            <Button size="sm" onClick={() => setClientOpen(true)}><Plus className="size-4" /> Add client</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.clients.map((c) => {
            const invoices = data.invoices.filter((i) => i.client_id === c.id)
            const open = invoices.filter((i) => i.status === "open")
            const overdueCount = open.filter((i) => daysUntil(i.due_at) < 0).length
            const outstandingTotal = open.reduce((s, i) => s + i.amount, 0)
            const collectedTotal = invoices.filter((i) => i.status === "paid").reduce((s, i) => s + i.amount, 0)
            return (
              <div key={c.id} data-stagger className="rounded-xl border border-border/60 bg-card p-4 transition-shadow hover:shadow-md sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar className="size-9">
                      <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">{c.name.charAt(0)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{c.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{c.email}</p>
                    </div>
                  </div>
                  <Menu
                    width="w-44"
                    trigger={<MoreHorizontal className="size-4" />}
                    triggerClassName="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                    items={[
                      { label: "Add invoice", icon: Plus, onClick: () => { setInvoiceTarget(c.id); setIForm({ amount: "", due: "", notes: "" }) } },
                      { separator: true },
                      { label: "Delete client", icon: Trash2, danger: true, onClick: () => { onDeleteClient(c.id); notify({ type: "warning", title: "Client removed", description: `${c.name} and their invoices were deleted.` }) } },
                    ]}
                  />
                </div>
                {c.notes ? <p className="mt-2 text-[11px] text-muted-foreground">{c.notes}</p> : null}

                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                  <span className="text-muted-foreground">Outstanding <b className="ml-1 font-semibold text-amber-500 tabular-nums">{usd(outstandingTotal)}</b></span>
                  <span className="text-muted-foreground">Collected <b className="ml-1 font-semibold text-emerald-500 tabular-nums">{usd(collectedTotal)}</b></span>
                  {overdueCount > 0 && <Badge variant="outline" className="border-red-500/30 bg-red-500/10 text-[10px] text-red-500">{overdueCount} overdue</Badge>}
                </div>

                <div className="mt-4 space-y-2">
                  {invoices.length === 0 ? (
                    <p className="rounded-lg bg-muted/30 px-3 py-3 text-xs text-muted-foreground">No invoices yet.</p>
                  ) : (
                    invoices.map((mi) => {
                      const until = daysUntil(mi.due_at)
                      const overdue = mi.status === "open" && until < 0
                      const dueLabel = mi.status === "paid"
                        ? `Paid ${mi.paid_at ? fmtDate(mi.paid_at.slice(0, 10)) : ""}`
                        : mi.status === "void"
                          ? "Voided"
                          : overdue ? `${Math.abs(until)}d overdue` : `Due ${fmtDate(mi.due_at)} (in ${until}d)`
                      return (
                        <div key={mi.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/30 px-3 py-2">
                          <div className="min-w-0">
                            <p className="font-mono text-[10px] text-muted-foreground">INV-{mi.id.slice(0, 4).toUpperCase()}</p>
                            <p className={`text-xs ${overdue ? "text-red-500" : "text-muted-foreground"}`}>
                              {dueLabel}
                              {mi.reminders_on === false && mi.status === "open" ? " · reminders off" : ""}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-sm font-semibold tabular-nums">{usd(mi.amount)}</span>
                            <Badge variant="outline" className={
                              mi.status === "paid" ? "border-emerald-500/30 bg-emerald-500/10 text-[9px] text-emerald-500"
                                : mi.status === "void" ? "border-border bg-muted text-[9px] text-muted-foreground"
                                : overdue ? "border-red-500/30 bg-red-500/10 text-[9px] text-red-500"
                                : "border-amber-500/30 bg-amber-500/10 text-[9px] text-amber-500"
                            }>
                              {mi.status === "paid" ? "PAID" : mi.status === "void" ? "VOID" : overdue ? "OVERDUE" : "OPEN"}
                            </Badge>
                            <Menu
                              width="w-48"
                              trigger={<MoreHorizontal className="size-4" />}
                              triggerClassName="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                              items={[
                                { label: "Invoice settings", icon: Settings, onClick: () => setSettingsFor(mi) },
                                { label: "Remind now", icon: Mail, disabled: mi.status !== "open", onClick: () => notify({ type: "info", title: "Reminder queued", description: `${c.name} - nudged about INV-${mi.id.slice(0, 4).toUpperCase()}.` }) },
                                { label: "Mark paid", icon: CheckCircle2, disabled: mi.status !== "open", onClick: () => { manualApi.markPaid(mi.id); notify({ type: "success", title: "Invoice paid", description: `${c.name} - ${usd(mi.amount)} marked as collected.` }) } },
                                { label: mi.status === "void" ? "Reopen" : "Void", icon: Ban, onClick: () => manualApi[mi.status === "void" ? "reopenInvoice" : "voidInvoice"](mi.id) },
                                { separator: true },
                                { label: "Delete", icon: Trash2, danger: true, onClick: () => { manualApi.deleteInvoice(mi.id); notify({ type: "warning", title: "Invoice deleted" }) } },
                              ]}
                            />
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => { setInvoiceTarget(c.id); setIForm({ amount: "", due: "", notes: "" }) }}
                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border/70 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
                >
                  <Plus className="size-3.5" /> Add invoice for {c.name.split(" ")[0]}
                </button>
              </div>
            )
          })}
        </div>
      )}

      {/* Add client modal */}
      <Modal
        open={clientOpen}
        onClose={() => setClientOpen(false)}
        title="Add a client"
        description="Works with or without Stripe. They appear in Connect and Decide immediately."
        footer={
          <>
            <Button variant="outline" onClick={() => setClientOpen(false)}>Cancel</Button>
            <Button onClick={submitClient} disabled={!clientFormValid}>Add client</Button>
          </>
        }
      >
        <div>
          <Label htmlFor="c-name">Client name</Label>
          <Input id="c-name" value={cForm.name} onChange={(e) => setCForm({ ...cForm, name: e.target.value })} placeholder="Acme Studio" />
        </div>
        <div>
          <Label htmlFor="c-email">Client email</Label>
          <Input id="c-email" type="email" value={cForm.email} onChange={(e) => setCForm({ ...cForm, email: e.target.value })} placeholder="accounts@acme.com" />
        </div>
        <div>
          <Label htmlFor="c-notes">Notes (optional)</Label>
          <Input id="c-notes" value={cForm.notes} onChange={(e) => setCForm({ ...cForm, notes: e.target.value })} placeholder="Pays by bank transfer" />
        </div>
      </Modal>

      {/* Add invoice modal */}
      <Modal
        open={invoiceTarget !== null}
        onClose={() => setInvoiceTarget(null)}
        title="New invoice"
        description="Manual invoice - tracked and reminded by Duely, no Stripe needed."
        footer={
          <>
            <Button variant="outline" onClick={() => setInvoiceTarget(null)}>Cancel</Button>
            <Button onClick={submitInvoice} disabled={!invoiceFormValid}>Create invoice</Button>
          </>
        }
      >
        <div>
          <Label htmlFor="i-amount">Amount (USD)</Label>
          <Input id="i-amount" type="number" min="0" step="0.01" value={iForm.amount} onChange={(e) => setIForm({ ...iForm, amount: e.target.value })} placeholder="850.00" />
        </div>
        <div>
          <Label htmlFor="i-due">Due date</Label>
          <Input id="i-due" type="date" value={iForm.due} onChange={(e) => setIForm({ ...iForm, due: e.target.value })} />
        </div>
        <div>
          <Label htmlFor="i-notes">Notes (optional)</Label>
          <Input id="i-notes" value={iForm.notes} onChange={(e) => setIForm({ ...iForm, notes: e.target.value })} placeholder="Retainer for December" />
        </div>
        <p className="text-xs text-muted-foreground">Reminders default to every 7 days until paid. Change anytime via Invoice settings.</p>
      </Modal>

      <InvoiceSettingsModal
        invoice={settingsFor}
        onClose={() => setSettingsFor(null)}
        onSave={(patch) => {
          if (!settingsFor) return
          manualApi.updateInvoice(settingsFor.id, patch)
          notify({ type: "success", title: "Invoice updated", description: "Settings applied across the ledger." })
        }}
      />
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────
// TRACK - stats + animated email event timeline
// ─────────────────────────────────────────────────────────────────────────

function TrackView() {
  const staggerRef = useStagger()
  return (
    <div ref={staggerRef} className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Track</h2>
        <p className="mt-1 text-sm text-muted-foreground">Every reminder email, logged. See who opened, clicked, replied or ignored.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TRACKING_STATS.map((s) => (
          <div key={s.label} data-stagger className="rounded-xl border border-border/60 bg-card p-4 transition-transform hover:-translate-y-0.5">
            <p className="text-[10px] font-medium tracking-wider text-muted-foreground uppercase">{s.label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{s.value}</p>
            <p className="mt-1 text-[11px] text-emerald-500">{s.delta}</p>
          </div>
        ))}
      </div>

      <Card className="shadow-sm">
        <div className="border-b border-border/60 p-4">
          <h3 className="text-sm font-semibold">Live email activity</h3>
          <p className="text-xs text-muted-foreground">Newest events across all invoices.</p>
        </div>
        <div className="divide-y divide-border/40">
          {MOCK_EMAIL_EVENTS.map((ev) => {
            const meta = EVENT_META[ev.type]
            return (
              <div key={ev.id} data-stagger className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/30">
                <div className={`grid size-8 shrink-0 place-items-center rounded-lg bg-muted/60 ${meta.className}`}>
                  <meta.icon className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{meta.label} · {ev.invoice_ref}</p>
                  <p className="truncate text-xs text-muted-foreground">{ev.client_name}</p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">{ev.time_ago}</span>
              </div>
            )
          })}
        </div>
      </Card>

      <Card className="shadow-sm">
        <div className="p-4">
          <h3 className="text-sm font-semibold">How reminders work</h3>
          <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
            <li>- First reminder 3 days before the due date.</li>
            <li>- Then every 7 days (or the cadence set per invoice) until paid or voided.</li>
            <li>- Open, click and reply tracking is automatic on every send.</li>
            <li>- Replies land in Respond, matched to the right invoice by AI.</li>
          </ul>
        </div>
      </Card>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────
// RESPOND - AI matched client replies
// ─────────────────────────────────────────────────────────────────────────

const INTENT_META: Record<string, { label: string; className: string }> = {
  promise: { label: "Promise to pay", className: "border-amber-500/30 bg-amber-500/10 text-amber-500" },
  dispute: { label: "Dispute", className: "border-red-500/30 bg-red-500/10 text-red-500" },
  "paid-claim": { label: "Claims paid", className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-500" },
  question: { label: "Question", className: "border-sky-500/30 bg-sky-500/10 text-sky-500" },
  ignore: { label: "No response", className: "border-border bg-muted text-muted-foreground" },
}

function RespondView({ notify }: { notify: Notify }) {
  const staggerRef = useStagger()
  const [matchedIds, setMatchedIds] = React.useState<string[]>([])
  const isMatched = (id: string, base: boolean) => base || matchedIds.includes(id)

  return (
    <div ref={staggerRef} className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Respond</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Client replies, matched to the right invoice automatically. You only handle the ones that need you.
        </p>
      </div>

      <div className="space-y-3">
        {MOCK_REPLIES.map((r) => {
          const meta = INTENT_META[r.intent] ?? INTENT_META.question
          const matched = isMatched(r.id, r.matched)
          return (
            <div key={r.id} data-stagger className="rounded-xl border border-border/60 bg-card p-4 transition-shadow hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar className="size-9">
                    <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">{r.client_name.charAt(0)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{r.client_name}</p>
                    <p className="text-xs text-muted-foreground">{r.time_ago}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant="outline" className={meta.className}>{meta.label}</Badge>
                  <Badge variant="outline" className={matched ? "border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-500" : "border-border bg-muted text-[10px] text-muted-foreground"}>
                    {matched ? "MATCHED" : "PENDING"}
                  </Badge>
                </div>
              </div>
              <p className="mt-3 rounded-lg bg-muted/30 p-3 text-sm text-foreground/90 italic">&quot;{r.body}&quot;</p>
              {!matched && (
                <div className="mt-3 flex items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">Duely could not confidently match this reply.</p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => { setMatchedIds((prev) => [...prev, r.id]); notify({ type: "success", title: "Reply matched", description: `${r.client_name} linked to their open invoice.` }) }}
                  >
                    <CheckCheck className="size-3.5" /> Match to invoice
                  </Button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────
// DECIDE - executive analytics, theme-aware chart, aging buckets
// ─────────────────────────────────────────────────────────────────────────

function DecideView({ invoices, dark }: { invoices: Invoice[]; dark: boolean }) {
  const staggerRef = useStagger()
  const C = dark ? CHART_COLORS : CHART_COLORS_LIGHT

  const paidInv = invoices.filter((i) => i.status === "paid")
  const openInv = invoices.filter((i) => i.status === "open" || i.status === "overdue")
  const totalCollected = paidInv.reduce((s, i) => s + i.amount, 0)
  const totalOutstanding = openInv.reduce((s, i) => s + i.amount, 0)
  const paidWithDays = paidInv.filter((i) => typeof i.days_to_pay === "number")
  const avgDaysToPay = paidWithDays.length
    ? paidWithDays.reduce((s, i) => s + (i.days_to_pay ?? 0), 0) / paidWithDays.length
    : 0
  const activeClients = new Set(invoices.filter((i) => i.status !== "void").map((i) => i.client_name)).size

  const daysOverdue = (i: Invoice) => -(i.days_until_due ?? 0)
  const aging = [
    { label: "1-30 days overdue", invs: openInv.filter((i) => daysOverdue(i) >= 1 && daysOverdue(i) <= 30) },
    { label: "31-60 days overdue", invs: openInv.filter((i) => daysOverdue(i) > 30 && daysOverdue(i) <= 60) },
    { label: "60+ days overdue", invs: openInv.filter((i) => daysOverdue(i) > 60) },
  ]

  const kpis = [
    { label: "Collected", node: <Ticker value={totalCollected / 100} format={(n) => usd(n * 100)} />, tone: "text-emerald-500" },
    { label: "Outstanding", node: <Ticker value={totalOutstanding / 100} format={(n) => usd(n * 100)} />, tone: "text-amber-500" },
    { label: "Avg days to pay", node: <Ticker value={avgDaysToPay} format={(n) => n.toFixed(1)} />, tone: "" },
    { label: "Active clients", node: <Ticker value={activeClients} format={(n) => String(Math.round(n))} />, tone: "" },
  ]

  return (
    <div ref={staggerRef} className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Decide</h2>
        <p className="mt-1 text-sm text-muted-foreground">Every number the head of payments needs, in one screen.</p>
      </div>

      <div data-stagger className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-xl border border-border/60 bg-card p-4 transition-transform hover:-translate-y-0.5">
            <p className="text-[10px] font-medium tracking-wider text-muted-foreground uppercase">{k.label}</p>
            <p className={`mt-1 text-xl font-bold tabular-nums sm:text-2xl ${k.tone}`}>{k.node}</p>
          </div>
        ))}
      </div>

      <div data-stagger className="grid gap-4 lg:grid-cols-5">
        <Card className="shadow-sm lg:col-span-3">
          <div className="border-b border-border/60 p-4">
            <h3 className="text-sm font-semibold">Collected vs outstanding</h3>
            <p className="text-xs text-muted-foreground">Last 6 months, USD.</p>
          </div>
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={MOCK_CHART_DATA} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                <CartesianGrid stroke={C.grid} vertical={false} />
                <XAxis dataKey="month" tick={{ fill: C.tick, fontSize: 11 }} axisLine={{ stroke: C.grid }} tickLine={false} />
                <YAxis tick={{ fill: C.tick, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`} />
                <Tooltip
                  cursor={{ fill: C.grid, opacity: 0.4 }}
                  contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: "0.5rem", color: "var(--foreground)" }}
                  labelStyle={{ color: "var(--foreground)" }}
                 formatter={(value, name) => [`$${((Number(value) || 0) / 1000).toFixed(1)}k`, name === "collected" ? "Collected" : "Outstanding"]}
                />
                <Bar dataKey="collected" fill={C.collected} radius={[4, 4, 0, 0]} maxBarSize={26} />
                <Bar dataKey="outstanding" fill={C.outstanding} radius={[4, 4, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="shadow-sm lg:col-span-2">
          <div className="border-b border-border/60 p-4">
            <h3 className="text-sm font-semibold">Aging</h3>
            <p className="text-xs text-muted-foreground">Outstanding by how late it is.</p>
          </div>
          <div className="divide-y divide-border/40">
            {aging.map((b) => {
              const total = b.invs.reduce((s, i) => s + i.amount, 0)
              const max = Math.max(...aging.map((x) => x.invs.reduce((s, i) => s + i.amount, 0)), 1)
              return (
                <div key={b.label} data-stagger className="p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{b.label}</span>
                    <span className="tabular-nums text-muted-foreground">{usd(total)} · {b.invs.length}</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${(total / max) * 100}%` }}
                      transition={{ duration: 0.8, ease: EASE }}
                      className={`h-full rounded-full ${total > 0 ? (b.label.startsWith("60") ? "bg-red-500" : b.label.startsWith("31") ? "bg-amber-500" : "bg-sky-500") : "bg-transparent"}`}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      </div>
    </div>
  )
}