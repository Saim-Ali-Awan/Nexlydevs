// src/components/duely/toast.tsx
"use client"

import * as React from "react"
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react"

import { cn } from "@/lib/utils"

type ToastType = "success" | "error" | "warning" | "info"

export interface ToastPayload {
  type: ToastType
  title: string
  description?: string
}

interface ToastItem extends ToastPayload {
  id: number
}

const ToastContext = React.createContext<{ add: (t: ToastPayload) => void } | null>(null)

const ICONS: Record<ToastType, React.ComponentType<{ className?: string }>> = {
  success: CheckCircle2,
  error: AlertTriangle,
  warning: AlertTriangle,
  info: Info,
}

const ICON_STYLES: Record<ToastType, string> = {
  success: "text-emerald-500",
  error: "text-red-500",
  warning: "text-amber-500",
  info: "text-zinc-400",
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([])

  const add = React.useCallback((t: ToastPayload) => {
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev.slice(-3), { ...t, id }]) // keep max 4
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id))
    }, 4200)
  }, [])

  const dismiss = (id: number) =>
    setToasts((prev) => prev.filter((x) => x.id !== id))

  return (
    <ToastContext.Provider value={{ add }}>
      {children}
      {/* Toasts only ever render after user interaction → zero hydration risk */}
      <div className="pointer-events-none fixed right-4 bottom-24 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 md:bottom-6">
        {toasts.map((t) => {
          const Icon = ICONS[t.type]
          return (
            <div
              key={t.id}
              className="pointer-events-auto flex items-start gap-3 rounded-xl border border-border/60 bg-popover/95 p-3.5 shadow-lg backdrop-blur"
            >
              <Icon className={cn("mt-0.5 size-4 shrink-0", ICON_STYLES[t.type])} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{t.title}</p>
                {t.description ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">{t.description}</p>
                ) : null}
              </div>
              <button
                onClick={() => dismiss(t.id)}
                className="text-muted-foreground transition-colors hover:text-foreground"
                aria-label="Dismiss"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = React.useContext(ToastContext)
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>")
  return ctx // keeps your existing `toast.add({...})` call sites working
}