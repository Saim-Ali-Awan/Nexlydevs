"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import gsap from "gsap"
import { motion, AnimatePresence, MotionConfig, animate } from "framer-motion"
import {
  LayoutDashboard,
  FileText,
  Users,
  CreditCard,
  Loader2,
  RefreshCw,
  LogOut,
  AlertTriangle,
  Trash2,
  TrendingUp,
  Clock,
  Receipt,
  UserCheck,
  Sparkles,
  CheckCircle2,
  X,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import type { User } from "@supabase/supabase-js"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Card, Metric, Text, Title, BarChart } from "@tremor/react"

type Tab = "overview" | "invoices" | "clients" | "billing"

interface InvoiceRecord {
  id: string
  user_id: string
  client_name?: string | null
  client_email?: string | null
  amount: number
  status: string
  created_at: string
}

interface ClientSummary {
  name: string
  email: string
  invoiceCount: number
  totalAmount: number
}

const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "invoices", label: "Invoices", icon: FileText },
  { id: "clients", label: "Clients", icon: Users },
  { id: "billing", label: "Billing", icon: CreditCard },
]

const DEMO_CHART_DATA = [
  { month: "Jan", Collected: 4000, Outstanding: 2400 },
  { month: "Feb", Collected: 3000, Outstanding: 1398 },
  { month: "Mar", Collected: 2000, Outstanding: 9800 },
  { month: "Apr", Collected: 2780, Outstanding: 3908 },
  { month: "May", Collected: 1890, Outstanding: 4800 },
  { month: "Jun", Collected: 2390, Outstanding: 3800 },
]

const MONTH_ORDER = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]

function CountUp({
  value,
  prefix = "$",
  decimals = 0,
}: {
  value: number
  prefix?: string
  decimals?: number
}) {
  const [display, setDisplay] = React.useState(0)

  React.useEffect(() => {
    const controls = animate(0, value, {
      duration: 1.4,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(latest),
    })
    return () => controls.stop()
  }, [value])

  return (
    <span className="tabular-nums">
      {prefix}
      {display.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
    </span>
  )
}

export default function DuelyDashboard() {
  const [activeTab, setActiveTab] = React.useState<Tab>("overview")
  const [user, setUser] = React.useState<User | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [isSyncing, setIsSyncing] = React.useState(false)
  const [invoices, setInvoices] = React.useState<InvoiceRecord[]>([])

  const [showLogout, setShowLogout] = React.useState(false)
  const [loggingOut, setLoggingOut] = React.useState(false)
  const [showCancel, setShowCancel] = React.useState(false)
  const [cancelling, setCancelling] = React.useState(false)

  const containerRef = React.useRef<HTMLDivElement>(null)
  const router = useRouter()
  const supabase = React.useMemo(() => createClient(), [])

  const fetchInvoices = React.useCallback(
    async (userId: string) => {
      const { data, error } = await supabase
        .from("invoices")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })

      if (error) {
        toast.add({
          type: "error",
          title: "Failed to load invoices",
          description: error.message,
        })
        return
      }

      if (data) setInvoices(data as InvoiceRecord[])
    },
    [supabase]
  )

  const initDashboard = React.useCallback(async () => {
    try {
      const params = new URLSearchParams(window.location.search)
      const sessionId = params.get("session_id")
      if (sessionId) {
        router.replace(`/welcome?session_id=${encodeURIComponent(sessionId)}`)
        return
      }

      await supabase.auth.refreshSession()
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser()

      if (!authUser) {
        router.replace("/login")
        return
      }

      if (authUser.user_metadata?.hasDuelyAccess !== true) {
        router.replace("/pricing")
        return
      }

      setUser(authUser)
      await fetchInvoices(authUser.id)
    } finally {
      setLoading(false)
    }
  }, [supabase, router, fetchInvoices])

  React.useEffect(() => {
    initDashboard()
  }, [initDashboard])

  // GSAP entrance & ambient motion scoped to active tab
  React.useEffect(() => {
    if (loading || !containerRef.current) return

    const ctx = gsap.context(() => {
      gsap.from(".gsap-kpi", {
        y: 24,
        opacity: 0,
        scale: 0.96,
        duration: 0.65,
        stagger: 0.09,
        ease: "power3.out",
        clearProps: "transform",
      })

      gsap.from(".gsap-panel", {
        y: 28,
        opacity: 0,
        duration: 0.75,
        delay: 0.18,
        ease: "power3.out",
        clearProps: "transform",
      })

      gsap.from(".gsap-row", {
        x: -14,
        opacity: 0,
        duration: 0.45,
        stagger: 0.04,
        ease: "power2.out",
        clearProps: "transform",
      })

      gsap.to(".gsap-float", {
        y: -4,
        duration: 2.2,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      })
    }, containerRef)

    return () => ctx.revert()
  }, [loading, activeTab, invoices.length])

  const handleSync = async () => {
    if (!user || isSyncing) return
    setIsSyncing(true)
    try {
      const res = await fetch("/api/duely/sync", { method: "POST" })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || "Unable to sync Stripe invoices.")
      }
      toast.add({
        type: "success",
        title: "Sync complete",
        description: `Synced ${data.count ?? 0} invoice${data.count === 1 ? "" : "s"}.`,
      })
      await fetchInvoices(user.id)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unexpected sync error"
      toast.add({ type: "error", title: "Sync failed", description: message })
    } finally {
      setIsSyncing(false)
    }
  }

  const performLogout = async () => {
    setLoggingOut(true)
    await supabase.auth.signOut()
    router.push("/")
  }

  const performCancel = async () => {
    setCancelling(true)
    const { error } = await supabase.auth.updateUser({
      data: { hasDuelyAccess: false },
    })

    if (error) {
      toast.add({ type: "error", title: "Error", description: error.message })
      setCancelling(false)
      return
    }

    await supabase.auth.refreshSession()
    toast.add({
      type: "success",
      title: "Access revoked",
      description: "Lifetime license removed.",
    })

    setTimeout(async () => {
      await supabase.auth.signOut()
      router.push("/")
    }, 800)
  }

  const totalOutstanding = React.useMemo(
    () =>
      invoices
        .filter((inv) => inv.status === "open")
        .reduce((sum, inv) => sum + inv.amount / 100, 0),
    [invoices]
  )

  const totalCollected = React.useMemo(
    () =>
      invoices
        .filter((inv) => inv.status === "paid")
        .reduce((sum, inv) => sum + inv.amount / 100, 0),
    [invoices]
  )

  const clientSummaries = React.useMemo<ClientSummary[]>(() => {
    const map = new Map<string, ClientSummary>()
    for (const inv of invoices) {
      const email = inv.client_email?.trim()
      if (!email) continue
      const existing = map.get(email)
      if (existing) {
        existing.invoiceCount += 1
        existing.totalAmount += inv.amount / 100
        if (!existing.name && inv.client_name) {
          existing.name = inv.client_name
        }
      } else {
        map.set(email, {
          name: inv.client_name?.trim() || email.split("@")[0] || "Client",
          email,
          invoiceCount: 1,
          totalAmount: inv.amount / 100,
        })
      }
    }
    return Array.from(map.values())
  }, [invoices])

  const userChartData = React.useMemo(() => {
    if (!invoices.length) return DEMO_CHART_DATA

    const grouped = invoices.reduce<
      Record<string, { month: string; Collected: number; Outstanding: number }>
    >((acc, inv) => {
      const date = new Date(inv.created_at)
      const month = date.toLocaleString("en-US", { month: "short" })
      if (!acc[month]) {
        acc[month] = { month, Collected: 0, Outstanding: 0 }
      }
      const amount = inv.amount / 100
      if (inv.status === "paid") {
        acc[month].Collected += amount
      } else if (inv.status === "open") {
        acc[month].Outstanding += amount
      }
      return acc
    }, {})

    return Object.values(grouped).sort(
      (a, b) => MONTH_ORDER.indexOf(a.month) - MONTH_ORDER.indexOf(b.month)
    )
  }, [invoices])

  if (loading) {
    return (
      <div className="flex h-screen w-full overflow-hidden bg-background">
        <div className="hidden w-64 shrink-0 flex-col gap-4 border-r border-border bg-card p-4 md:flex">
          <div className="h-8 w-32 animate-pulse rounded-lg bg-muted" />
          <div className="mt-4 space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 w-full animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        </div>
        <div className="flex-1 space-y-6 overflow-y-auto p-6 md:p-10">
          <div className="h-10 w-48 animate-pulse rounded-lg bg-muted" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-32 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
          <div className="mt-8 h-80 w-full animate-pulse rounded-2xl bg-muted" />
        </div>
      </div>
    )
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={containerRef}
        className="relative flex h-screen w-full overflow-hidden bg-background text-foreground selection:bg-primary/20"
      >
        {/* Subtle ambient gradient glow */}
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div className="gsap-float absolute -top-32 right-1/4 h-96 w-96 rounded-full bg-emerald-500/5 blur-3xl" />
          <div className="absolute -bottom-32 left-1/4 h-96 w-96 rounded-full bg-primary/5 blur-3xl" />
        </div>

        {/* DESKTOP SIDEBAR */}
        <aside className="z-20 hidden h-full w-64 shrink-0 flex-col border-r border-border/80 bg-card/90 backdrop-blur-md md:flex">
          <div className="flex h-16 items-center justify-between border-b border-border/80 px-6">
            <Link href="/" className="group flex items-center gap-2.5">
              <motion.div
                whileHover={{ rotate: 8, scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="grid h-7 w-7 place-items-center rounded-lg bg-foreground shadow-sm"
              >
                <span className="text-xs font-bold text-background">D</span>
              </motion.div>
              <span className="text-lg font-semibold tracking-tight">Duely App</span>
            </Link>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
              <Sparkles className="h-2.5 w-2.5" /> Pro
            </span>
          </div>

          <nav aria-label="Primary navigation" className="flex-1 space-y-1.5 overflow-y-auto p-4">
            {TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <motion.button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.98 }}
                  className={`relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "text-foreground"
                      : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="desktop-sidebar-pill"
                      className="absolute inset-0 -z-10 rounded-xl border border-border/60 bg-secondary shadow-xs"
                      transition={{ type: "spring", stiffness: 360, damping: 28 }}
                    />
                  )}
                  <Icon
                    className={`h-4 w-4 transition-colors ${
                      isActive ? "text-primary" : "text-muted-foreground"
                    }`}
                  />
                  <span>{tab.label}</span>
                  {tab.id === "invoices" && invoices.length > 0 && (
                    <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                      {invoices.length}
                    </span>
                  )}
                </motion.button>
              )
            })}
          </nav>

          <div className="space-y-3 border-t border-border/80 p-4">
            {user?.email && (
              <div className="truncate rounded-xl bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                Signed in as <span className="font-medium text-foreground">{user.email}</span>
              </div>
            )}
            <Button
              variant="ghost"
              onClick={() => setShowLogout(true)}
              className="w-full justify-start gap-3 rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="h-4 w-4" /> Log out
            </Button>
          </div>
        </aside>

        {/* MAIN SCROLLABLE CONTENT AREA */}
        <div className="relative z-10 flex h-full min-w-0 flex-1 flex-col overflow-y-auto">
          {/* MOBILE HEADER */}
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border/70 bg-card/75 px-4 backdrop-blur-xl md:hidden">
            <Link href="/" className="flex items-center gap-2">
              <div className="grid h-6 w-6 place-items-center rounded-md bg-foreground">
                <span className="text-xs font-bold text-background">D</span>
              </div>
              <span className="text-base font-semibold tracking-tight">Duely</span>
            </Link>
            <div className="flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="icon"
                onClick={handleSync}
                disabled={isSyncing}
                aria-label="Sync Stripe"
                className="h-9 w-9 rounded-full text-muted-foreground"
              >
                <RefreshCw className={`h-4 w-4 ${isSyncing ? "animate-spin" : ""}`} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowLogout(true)}
                aria-label="Log out"
                className="h-9 w-9 rounded-full text-muted-foreground hover:text-destructive"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </header>

          {/* MAIN WORKSPACE */}
          <main className="flex-1 px-4 py-6 pb-28 sm:px-6 md:px-10 md:py-10 md:pb-12">
            <AnimatePresence mode="wait">
              {/* OVERVIEW TAB */}
              {activeTab === "overview" && (
                <motion.div
                  key="overview"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="mx-auto w-full max-w-6xl space-y-8"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <motion.h1
                        initial={{ opacity: 0, x: -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.4 }}
                        className="text-2xl font-semibold tracking-tight sm:text-3xl"
                      >
                        Overview
                      </motion.h1>
                      <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.1 }}
                        className="mt-1 text-sm text-muted-foreground sm:text-base"
                      >
                        Welcome back, <span className="font-medium text-foreground">{user?.email}</span>.
                      </motion.p>
                    </div>

                    <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }}>
                      <Button
                        variant="default"
                        onClick={handleSync}
                        disabled={isSyncing}
                        className="w-full rounded-full px-5 shadow-md transition-shadow hover:shadow-lg sm:w-auto"
                      >
                        <RefreshCw
                          className={`mr-2 h-4 w-4 ${isSyncing ? "animate-spin" : ""}`}
                        />
                        {isSyncing ? "Syncing..." : "Sync Stripe"}
                      </Button>
                    </motion.div>
                  </div>

                  {/* KPI CARDS */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <motion.div
                      whileHover={{ y: -4 }}
                      transition={{ type: "spring", stiffness: 400, damping: 25 }}
                      className="gsap-kpi"
                    >
                      <Card className="h-full rounded-2xl border-border/80 bg-card/90 transition-colors hover:border-amber-500/40">
                        <div className="flex items-center justify-between">
                          <Text className="font-medium">Outstanding</Text>
                          <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                            <Clock className="h-4 w-4" />
                          </span>
                        </div>
                        <Metric className="mt-2">
                          <CountUp value={totalOutstanding} />
                        </Metric>
                      </Card>
                    </motion.div>

                    <motion.div
                      whileHover={{ y: -4 }}
                      transition={{ type: "spring", stiffness: 400, damping: 25 }}
                      className="gsap-kpi"
                    >
                      <Card className="h-full rounded-2xl border-border/80 bg-card/90 transition-colors hover:border-emerald-500/40">
                        <div className="flex items-center justify-between">
                          <Text className="font-medium">Collected</Text>
                          <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <TrendingUp className="h-4 w-4" />
                          </span>
                        </div>
                        <Metric className="mt-2">
                          <CountUp value={totalCollected} />
                        </Metric>
                      </Card>
                    </motion.div>

                    <motion.div
                      whileHover={{ y: -4 }}
                      transition={{ type: "spring", stiffness: 400, damping: 25 }}
                      className="gsap-kpi"
                    >
                      <Card className="h-full rounded-2xl border-border/80 bg-card/90 transition-colors hover:border-primary/40">
                        <div className="flex items-center justify-between">
                          <Text className="font-medium">Invoices</Text>
                          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
                            <Receipt className="h-4 w-4" />
                          </span>
                        </div>
                        <Metric className="mt-2">
                          <CountUp value={invoices.length} prefix="" />
                        </Metric>
                      </Card>
                    </motion.div>

                    <motion.div
                      whileHover={{ y: -4 }}
                      transition={{ type: "spring", stiffness: 400, damping: 25 }}
                      className="gsap-kpi"
                    >
                      <Card className="h-full rounded-2xl border-border/80 bg-card/90 transition-colors hover:border-primary/40">
                        <div className="flex items-center justify-between">
                          <Text className="font-medium">Clients</Text>
                          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
                            <UserCheck className="h-4 w-4" />
                          </span>
                        </div>
                        <Metric className="mt-2">
                          <CountUp value={clientSummaries.length} prefix="" />
                        </Metric>
                      </Card>
                    </motion.div>
                  </div>

                  {/* CASH FLOW CHART */}
                  <div className="gsap-panel">
                    <Card className="rounded-2xl border-border/80 bg-card/90 p-5 sm:p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <Title>Cash Flow</Title>
                          <Text className="mt-0.5 text-xs text-muted-foreground">
                            {invoices.length > 0
                              ? "Monthly breakdown from your synced Stripe invoices"
                              : "Showing sample data until invoices are synced"}
                          </Text>
                        </div>
                      </div>
                      <BarChart
                        className="mt-6 h-64 sm:h-72"
                        data={userChartData}
                        index="month"
                        categories={["Collected", "Outstanding"]}
                        colors={["emerald", "amber"]}
                        yAxisWidth={52}
                        showLegend={true}
                      />
                    </Card>
                  </div>
                </motion.div>
              )}

              {/* INVOICES TAB */}
              {activeTab === "invoices" && (
                <motion.div
                  key="invoices"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="mx-auto w-full max-w-6xl space-y-6"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                      Invoices
                    </h1>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleSync}
                      disabled={isSyncing}
                      className="w-fit rounded-full"
                    >
                      <RefreshCw
                        className={`mr-2 h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`}
                      />
                      {isSyncing ? "Syncing..." : "Refresh"}
                    </Button>
                  </div>

                  <div className="gsap-panel overflow-x-auto rounded-2xl border border-border/80 bg-card/95 shadow-xs">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead>Client</TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead>Amount</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {invoices.length === 0 ? (
                          <TableRow>
                            <TableCell
                              colSpan={4}
                              className="py-12 text-center text-muted-foreground"
                            >
                              No invoices yet. Click{" "}
                              <span className="font-medium text-foreground">Sync Stripe</span> to
                              import your records.
                            </TableCell>
                          </TableRow>
                        ) : (
                          invoices.map((inv) => (
                            <TableRow
                              key={inv.id}
                              className="gsap-row border-b border-border/70 transition-colors hover:bg-muted/50"
                            >
                              <TableCell className="font-medium">
                                {inv.client_name || "Unknown"}
                              </TableCell>
                              <TableCell className="text-muted-foreground">
                                {inv.client_email || "No Email"}
                              </TableCell>
                              <TableCell className="font-medium tabular-nums">
                                ${(inv.amount / 100).toLocaleString()}
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant={inv.status === "paid" ? "default" : "secondary"}
                                  className={
                                    inv.status === "paid"
                                      ? "bg-emerald-500 text-white hover:bg-emerald-600"
                                      : "bg-amber-500 text-white hover:bg-amber-600"
                                  }
                                >
                                  {inv.status}
                                </Badge>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </motion.div>
              )}

              {/* CLIENTS TAB */}
              {activeTab === "clients" && (
                <motion.div
                  key="clients"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="mx-auto w-full max-w-6xl space-y-6"
                >
                  <div className="flex items-center justify-between">
                    <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                      Clients
                    </h1>
                    <span className="text-sm text-muted-foreground">
                      {clientSummaries.length}{" "}
                      {clientSummaries.length === 1 ? "client" : "clients"}
                    </span>
                  </div>

                  {clientSummaries.length === 0 ? (
                    <div className="gsap-panel rounded-2xl border border-dashed border-border bg-card/60 p-10 text-center text-muted-foreground">
                      No clients synced yet. Sync your Stripe invoices to populate clients.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {clientSummaries.map((client) => (
                        <motion.div
                          key={client.email}
                          whileHover={{ y: -5, scale: 1.01 }}
                          whileTap={{ scale: 0.99 }}
                          transition={{ type: "spring", stiffness: 380, damping: 26 }}
                          className="gsap-kpi group rounded-2xl border border-border/80 bg-card/95 p-6 shadow-xs transition-colors hover:border-primary/40"
                        >
                          <div className="mb-4 flex items-center justify-between">
                            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary transition-transform group-hover:scale-105">
                              {client.name.charAt(0).toUpperCase()}
                            </div>
                            <Badge variant="secondary" className="rounded-full text-xs">
                              {client.invoiceCount}{" "}
                              {client.invoiceCount === 1 ? "invoice" : "invoices"}
                            </Badge>
                          </div>
                          <p className="truncate font-semibold text-foreground">{client.name}</p>
                          <p className="truncate text-sm text-muted-foreground">{client.email}</p>
                          <div className="mt-4 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                            Total billed:{" "}
                            <span className="font-semibold text-foreground tabular-nums">
                              ${client.totalAmount.toLocaleString()}
                            </span>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}

              {/* BILLING TAB */}
              {activeTab === "billing" && (
                <motion.div
                  key="billing"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="mx-auto w-full max-w-6xl space-y-6"
                >
                  <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                    Billing
                  </h1>

                  <div className="gsap-kpi relative overflow-hidden rounded-2xl border border-border/80 bg-card/95 p-6 text-center shadow-xs sm:p-8">
                    <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-500" />
                    <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <h2 className="text-xl font-semibold sm:text-2xl">
                      Duely Lifetime License
                    </h2>
                    <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground sm:text-base">
                      You have lifetime access to all premium features and Stripe sync tools.
                    </p>
                    <motion.div
                      animate={{ scale: [1, 1.04, 1] }}
                      transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                      className="mt-5 inline-block"
                    >
                      <Badge className="rounded-full bg-emerald-500 px-4 py-1 text-xs font-medium text-white hover:bg-emerald-500 sm:text-sm">
                        Active License
                      </Badge>
                    </motion.div>
                  </div>

                  <div className="gsap-panel rounded-2xl border border-destructive/30 bg-destructive/5 p-5 shadow-xs sm:p-6">
                    <div className="flex flex-col items-start gap-4 sm:flex-row">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-destructive/10 text-destructive">
                        <AlertTriangle className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-base font-semibold tracking-tight">
                          Revoke Lifetime Access
                        </h3>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                          Because this was a one-time payment, revoking access is permanent and
                          cannot be undone.
                        </p>
                        <motion.div
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          className="mt-4 inline-block"
                        >
                          <Button
                            variant="outline"
                            onClick={() => setShowCancel(true)}
                            className="rounded-full border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="mr-2 h-4 w-4" /> Revoke Access
                          </Button>
                        </motion.div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </main>
        </div>

        {/* MOBILE FLOATING DOCK */}
        <div className="fixed bottom-5 left-1/2 z-40 w-[94%] max-w-md -translate-x-1/2 md:hidden">
          <nav
            aria-label="Mobile navigation"
            className="flex items-center justify-between gap-1 rounded-full border border-border/80 bg-background/85 p-1.5 shadow-2xl backdrop-blur-xl"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 py-2.5 text-xs font-medium transition-colors ${
                    isActive ? "text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="mobile-dock-pill"
                      className="absolute inset-0 rounded-full bg-secondary shadow-xs"
                      transition={{ type: "spring", stiffness: 420, damping: 30 }}
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4 shrink-0" />
                  <span className="relative z-10 truncate">{tab.label}</span>
                </button>
              )
            })}
          </nav>
        </div>

        {/* LOGOUT MODAL */}
        <AnimatePresence>
          {showLogout && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="logout-modal-title"
              className="fixed inset-0 z-[60] flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => !loggingOut && setShowLogout(false)}
                className="absolute inset-0 bg-background/80 backdrop-blur-sm"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 12 }}
                transition={{ type: "spring", stiffness: 360, damping: 28 }}
                className="relative w-full max-w-[400px] rounded-2xl border border-border bg-card p-6 shadow-2xl"
              >
                <button
                  type="button"
                  aria-label="Close modal"
                  onClick={() => !loggingOut && setShowLogout(false)}
                  className="absolute right-4 top-4 rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
                <h2 id="logout-modal-title" className="text-lg font-semibold">
                  Log out of Duely?
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  You will need to sign in again to access your dashboard.
                </p>
                <div className="mt-6 flex justify-end gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setShowLogout(false)}
                    disabled={loggingOut}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={performLogout}
                    disabled={loggingOut}
                  >
                    {loggingOut ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Logging out...
                      </>
                    ) : (
                      "Log out"
                    )}
                  </Button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* REVOKE ACCESS MODAL */}
        <AnimatePresence>
          {showCancel && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="revoke-modal-title"
              className="fixed inset-0 z-[60] flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => !cancelling && setShowCancel(false)}
                className="absolute inset-0 bg-background/80 backdrop-blur-sm"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 12 }}
                transition={{ type: "spring", stiffness: 360, damping: 28 }}
                className="relative w-full max-w-[440px] rounded-2xl border border-border bg-card p-6 shadow-2xl"
              >
                <button
                  type="button"
                  aria-label="Close modal"
                  onClick={() => !cancelling && setShowCancel(false)}
                  className="absolute right-4 top-4 rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
                <h2
                  id="revoke-modal-title"
                  className="text-lg font-semibold text-destructive"
                >
                  Revoke Lifetime Access?
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  This will immediately revoke your Duely License and sign you out.{" "}
                  <strong className="text-foreground">No refund will be issued.</strong>
                </p>
                <div className="mt-6 flex justify-end gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setShowCancel(false)}
                    disabled={cancelling}
                  >
                    Keep Access
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={performCancel}
                    disabled={cancelling}
                  >
                    {cancelling ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Revoking...
                      </>
                    ) : (
                      "Yes, Revoke Access"
                    )}
                  </Button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}