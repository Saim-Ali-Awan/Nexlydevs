// src/lib/duely-data.ts
// Types + mock data layer (Phase A). Phase B swaps the MOCK_* arrays for
// Supabase queries - the types stay identical, so no view changes.

export type InvoiceStatus = "open" | "paid" | "overdue" | "void"
export type InvoiceSource = "stripe" | "paypal" | "woocommerce" | "manual"

export interface Invoice {
  id: string
  client_name: string
  client_email: string
  amount: number // cents
  status: InvoiceStatus
  source: InvoiceSource
  created_at: string // ISO date
  due_at: string
  paid_at?: string
  days_to_pay?: number
  days_until_due?: number
}

export type EmailEventType = "sent" | "opened" | "clicked" | "replied" | "paid" | "bounced"

export interface EmailEvent {
  id: string
  invoice_ref: string
  client_name: string
  type: EmailEventType
  time_ago: string // precomputed string - never Date.now() in render
}

export interface ClientReply {
  id: string
  client_name: string
  intent: "promise" | "dispute" | "paid-claim" | "question" | "ignore"
  body: string
  time_ago: string
  matched: boolean
}

export interface ManualClient {
  id: string
  name: string
  email: string
  notes?: string
  created_at: string
}

export interface ManualInvoice {
  id: string
  client_id: string
  amount: number // cents
  status: "open" | "paid" | "void"
  issue_at: string
  due_at: string
  paid_at: string | null
  notes?: string
  reminders_on?: boolean
  reminder_days?: number
}

export interface ManualData {
  clients: ManualClient[]
  invoices: ManualInvoice[]
}

// Literal hex only - SVG fill/stroke cannot resolve CSS variables.
export const CHART_COLORS = {
  collected: "#10b981",
  outstanding: "#f59e0b",
  grid: "#27272a",
  tick: "#a1a1aa",
}
export const CHART_COLORS_LIGHT = {
  collected: "#059669",
  outstanding: "#d97706",
  grid: "#e4e4e7",
  tick: "#52525b",
}

export const TRACKING_STATS = [
  { label: "Reminder emails sent", value: "1,284", delta: "+6.2% vs last month" },
  { label: "Average open rate", value: "62.4%", delta: "+3.1 pts" },
  { label: "Average reply rate", value: "18.9%", delta: "+1.4 pts" },
  { label: "Paid after a reminder", value: "311", delta: "24% of chased volume" },
]

export const MOCK_CHART_DATA = [
  { month: "Jul", collected: 18200, outstanding: 8400 },
  { month: "Aug", collected: 21400, outstanding: 7900 },
  { month: "Sep", collected: 19800, outstanding: 9200 },
  { month: "Oct", collected: 23600, outstanding: 7400 },
  { month: "Nov", collected: 24900, outstanding: 8800 },
  { month: "Dec", collected: 22100, outstanding: 6100 },
]

export const MOCK_INVOICES: Invoice[] = [
  { id: "f9a2c7", client_name: "Halvor Design Studio", client_email: "billing@halvor.design", amount: 480000, status: "paid", source: "stripe", created_at: "2026-08-02", due_at: "2026-09-01", paid_at: "2026-08-24", days_to_pay: 22 },
  { id: "b4c1de", client_name: "Nordic Freight Ltd", client_email: "ap@nordicfreight.com", amount: 1250000, status: "paid", source: "stripe", created_at: "2026-09-14", due_at: "2026-10-14", paid_at: "2026-10-09", days_to_pay: 25 },
  { id: "7de1ab", client_name: "Casa Verde Interiors", client_email: "hello@casaverde.io", amount: 320000, status: "open", source: "stripe", created_at: "2026-11-20", due_at: "2026-12-18", days_until_due: 11 },
  { id: "22ab90", client_name: "Trellis Marketing Group", client_email: "invoices@trellisgroup.com", amount: 950000, status: "overdue", source: "stripe", created_at: "2026-10-05", due_at: "2026-11-19", days_until_due: -18 },
  { id: "9c88e1", client_name: "Bluepeak Media", client_email: "ap@bluepeak.media", amount: 210000, status: "paid", source: "paypal", created_at: "2026-10-12", due_at: "2026-11-11", paid_at: "2026-11-02", days_to_pay: 21 },
  { id: "a03f6c", client_name: "Harbor & Line Boatyard", client_email: "office@harborline.com", amount: 760000, status: "open", source: "paypal", created_at: "2026-11-28", due_at: "2027-01-15", days_until_due: 39 },
  { id: "5d17ca", client_name: "Fika Coffee Roasters", client_email: "orders@fikacoffee.se", amount: 145000, status: "overdue", source: "woocommerce", created_at: "2026-10-22", due_at: "2026-11-21", days_until_due: -16 },
  { id: "e8b420", client_name: "Lumen Photography", client_email: "studio@lumenphoto.co", amount: 87000, status: "paid", source: "woocommerce", created_at: "2026-11-04", due_at: "2026-12-04", paid_at: "2026-11-30", days_to_pay: 26 },
  { id: "c6d933", client_name: "Atlas Freight Forwarding", client_email: "accounts@atlasff.com", amount: 2300000, status: "open", source: "stripe", created_at: "2026-11-30", due_at: "2027-01-30", days_until_due: 54 },
  { id: "18f2ba", client_name: "Pellis Legal LLP", client_email: "billing@pellis.legal", amount: 640000, status: "overdue", source: "stripe", created_at: "2026-09-28", due_at: "2026-11-27", days_until_due: -10 },
  { id: "44e07d", client_name: "Sagewood Wellness", client_email: "admin@sagewood.care", amount: 118000, status: "paid", source: "paypal", created_at: "2026-11-08", due_at: "2026-12-08", paid_at: "2026-12-01", days_to_pay: 23 },
  { id: "d9125f", client_name: "Ironclad Fabrication", client_email: "ap@ironcladfab.com", amount: 1520000, status: "open", source: "stripe", created_at: "2026-12-01", due_at: "2027-01-12", days_until_due: 36 },
]

export const MOCK_EMAIL_EVENTS: EmailEvent[] = [
  { id: "ev1", invoice_ref: "INV-22AB", client_name: "Trellis Marketing Group", type: "sent", time_ago: "2 days ago" },
  { id: "ev2", invoice_ref: "INV-22AB", client_name: "Trellis Marketing Group", type: "opened", time_ago: "1 day ago" },
  { id: "ev3", invoice_ref: "INV-22AB", client_name: "Trellis Marketing Group", type: "replied", time_ago: "3 hours ago" },
  { id: "ev4", invoice_ref: "INV-5D17", client_name: "Fika Coffee Roasters", type: "sent", time_ago: "9 days ago" },
  { id: "ev5", invoice_ref: "INV-5D17", client_name: "Fika Coffee Roasters", type: "bounced", time_ago: "9 days ago" },
  { id: "ev6", invoice_ref: "INV-18F2", client_name: "Pellis Legal LLP", type: "clicked", time_ago: "5 days ago" },
  { id: "ev7", invoice_ref: "INV-7DE1", client_name: "Casa Verde Interiors", type: "sent", time_ago: "just now" },
]

export const MOCK_REPLIES: ClientReply[] = [
  { id: "r1", client_name: "Trellis Marketing Group", intent: "promise", body: "Invoice is approved. Payment is scheduled for Friday.", time_ago: "3 hours ago", matched: true },
  { id: "r2", client_name: "Fika Coffee Roasters", intent: "dispute", body: "We never received the goods for this order. Please check with your warehouse.", time_ago: "2 days ago", matched: true },
  { id: "r3", client_name: "Pellis Legal LLP", intent: "paid-claim", body: "Payment was released from our side on the 28th. Could you confirm receipt?", time_ago: "4 days ago", matched: false },
  { id: "r4", client_name: "Bluepeak Media", intent: "question", body: "Can we switch future invoices to a different billing address?", time_ago: "1 week ago", matched: true },
  { id: "r5", client_name: "Casa Verde Interiors", intent: "ignore", body: "No response to the last two reminders.", time_ago: "2 weeks ago", matched: false },
]

export const SEED_MANUAL: ManualData = {
  clients: [
    { id: "mc-alpha", name: "Brighton Dental Care", email: "accounts@brightondental.com", notes: "Pays by bank transfer. Send reminders on Mondays.", created_at: "2026-11-18" },
    { id: "mc-beta", name: "Kaya Textiles", email: "finance@kayatextiles.co", notes: "Prefers invoice copies as PDF.", created_at: "2026-11-26" },
  ],
  invoices: [
    { id: "mi-1001", client_id: "mc-alpha", amount: 265000, status: "open", issue_at: "2026-11-18", due_at: "2026-12-16", paid_at: null, notes: "Website maintenance retainer, Q4.", reminders_on: true, reminder_days: 7 },
    { id: "mi-1002", client_id: "mc-beta", amount: 189000, status: "open", issue_at: "2026-11-26", due_at: "2026-11-30", paid_at: null, reminders_on: true, reminder_days: 3 },
    { id: "mi-1003", client_id: "mc-alpha", amount: 98000, status: "paid", issue_at: "2026-11-02", due_at: "2026-11-10", paid_at: "2026-11-08T14:22:00Z", reminders_on: false, reminder_days: 7 },
  ],
}

const usdFmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
export const usd = (cents: number): string => usdFmt.format(cents / 100)

// Fixed en-US + UTC - deterministic across server and client.
export const fmtDate = (iso: string): string =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  })

export const daysUntil = (iso: string): number =>
  Math.ceil((new Date(`${iso.slice(0, 10)}T00:00:00Z`).getTime() - Date.now()) / 86400000)