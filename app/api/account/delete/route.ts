import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { createClient as createServerClient } from "@/lib/supabase/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type Stage = "auth" | "config" | "data" | "auth-user"
type PgError = { message: string; code?: string | null } | null

function fail(stage: Stage, status: number, message: string, detail?: string) {
  return NextResponse.json({ stage, error: message, detail }, { status })
}

/** Work out WHY a delete failed, so we retry smarter instead of dying. */
function classify(e: PgError): "missing-column" | "missing-table" | "fk" | "other" | null {
  if (!e) return null
  const m = (e.message ?? "").toLowerCase()
  if (e.code === "42703" || (m.includes("column") && (m.includes("does not exist") || m.includes("could not find")))) {
    return "missing-column"
  }
  if (
    e.code === "42P01" ||
    m.includes("could not find the table") ||
    (m.includes("relation") && m.includes("does not exist")) ||
    m.includes("schema cache")
  ) {
    return "missing-table"
  }
  if (e.code === "23503" || m.includes("foreign key")) return "fk"
  return "other"
}

export async function POST(req: Request) {
  // 0. Block cross-site calls (session cookie rides along automatically)
  const origin = req.headers.get("origin")
  const host = req.headers.get("host")
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return fail("auth", 403, "Cross-origin request blocked.")
    } catch {
      return fail("auth", 403, "Invalid request origin.")
    }
  }

  // 1. Who is calling (session cookie, anon key is fine here)
  const supabase = await createServerClient()
  const { data, error: sessionError } = await supabase.auth.getUser()
 if (sessionError || !data.user) {
  return fail("auth", 401, "Session expired. Log in and try again.", sessionError?.message)
}
// Read user AFTER the guard: declared type is now `User` (non-null)
const user = data.user
  // 2. Service-role client — the only key allowed to call auth.admin
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  if (!url || !serviceKey) {
    return fail("config", 500, "SUPABASE_SERVICE_ROLE_KEY is not set on the server.")
  }
  // Guard: pasting the anon key is the #1 misconfiguration
  if (anonKey && serviceKey === anonKey) {
    return fail(
      "config",
      500,
      "SUPABASE_SERVICE_ROLE_KEY is the anon key, not the service_role key.",
      "Copy the service_role secret from Supabase Dashboard → Settings → API into .env.local, then restart the dev server."
    )
  }
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // 3. Best-effort cleanup of app rows:
  //    - table not created yet  -> skip silently
  //    - no user_id column      -> retry via invoice_id / client_id
  //    - anything else           -> note it and keep going; the final auth
  //                                 delete (step 4) tells us if it matters.
  //    NOTE: once you run fix-auth-users-cascade.sql, Postgres itself
  //    removes these rows automatically — this section is a safety net.
  const notes: string[] = []

  async function attemptDelete(table: string, column: string, value: string | string[]) {
    const { error } = Array.isArray(value)
      ? await admin.from(table).delete().in(column, value)
      : await admin.from(table).delete().eq(column, value)
    return { kind: error ? (classify(error) ?? "other") : ("ok" as const), error }
  }

  async function collectIds(table: string): Promise<string[]> {
    const { data: rows } = await admin.from(table).select("id").eq("user_id", user.id)
    return Array.isArray(rows) ? (rows as { id: string }[]).map((r) => r.id) : []
  }

  async function purge(table: string, fallbacks: Array<[string, string[]]>) {
    const first = await attemptDelete(table, "user_id", user.id)
    if (first.kind === "ok" || first.kind === "missing-table") return
    if (first.kind === "missing-column") {
      for (const [column, ids] of fallbacks) {
        if (ids.length === 0) continue
        const retry = await attemptDelete(table, column, ids)
        if (retry.kind === "ok" || retry.kind === "missing-column") continue
        notes.push(`${table}: ${retry.error?.message}`)
        return
      }
      return // no usable ownership column here
    }
    notes.push(`${table}: ${first.error?.message}`)
  }

  const invoiceIds = await collectIds("invoices")
  const clientIds = await collectIds("clients")
  await purge("email_events", [["invoice_id", invoiceIds], ["client_id", clientIds]])
  await purge("invoices", [["client_id", clientIds]])
  await purge("clients", [])

  // profiles is keyed by the auth uid (id), not user_id
  const profileAttempt = await attemptDelete("profiles", "id", user.id)
  if (profileAttempt.kind === "fk" || profileAttempt.kind === "other") {
    notes.push(`profiles: ${profileAttempt.error?.message}`)
  }

  // 4. The authoritative delete. If any row still references this user
  //    without ON DELETE CASCADE, this is where it finally surfaces.
  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id)
  if (deleteError) {
    const m = (deleteError.message ?? "").toLowerCase()
    const hint =
      m.includes("database error") || m.includes("foreign key") || m.includes("violates")
        ? "A table still references auth.users without ON DELETE CASCADE. Run fix-auth-users-cascade.sql in the Supabase SQL Editor (it re-creates those FKs with ON DELETE CASCADE), then try deleting again."
        : "Verify SUPABASE_SERVICE_ROLE_KEY is the service_role secret (Supabase → Settings → API) and that the dev server was restarted after editing .env.local."
    return fail("auth-user", 500, "Could not delete your account.", `${deleteError.message} — ${hint}`)
  }

  // 5. Clear the local session
  await supabase.auth.signOut().catch(() => {})

  return NextResponse.json({ ok: true, notes })
}