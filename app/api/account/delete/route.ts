import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { getPostHogClient } from '@/lib/posthog-server'

export const runtime = 'nodejs'

export async function POST() {
  try {
    // ---- Stage 1: who is asking to be deleted ----
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // ---- Stage 2: admin client (service role, server-only) ----
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!supabaseUrl || !serviceKey) {
      console.error('[delete-account] SUPABASE_SERVICE_ROLE_KEY missing')
      return NextResponse.json(
        { error: 'Server misconfigured: SUPABASE_SERVICE_ROLE_KEY missing.' },
        { status: 500 }
      )
    }
    const admin = createAdminClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    // ---- Stage 3: clear dependent rows BEFORE the user delete ----
    // The auth delete 500s ("Database error deleting user") when tables
    // hold FKs to auth.users without ON DELETE CASCADE. We clear this
    // user's rows first; any failure logs the table name so the blocker
    // identifies itself in the terminal.
    try {
      // Child-of-child: events tied to this user's invoices.
      const { data: ownInvoices } = await admin
        .from('invoices')
        .select('id')
        .eq('user_id', user.id)
      if (ownInvoices && ownInvoices.length > 0) {
        const ids = ownInvoices.map((r) => r.id)
        const { error: evErr } = await admin
          .from('email_events')
          .delete()
          .in('invoice_id', ids)
        if (evErr) console.error('[delete-account] email_events cleanup skipped:', evErr.message)
      }

      // Direct dependents of auth.users.
      const owners: Array<[string, string]> = [
        ['invoices', 'user_id'],
        ['stripe_connections', 'user_id'],
        ['profiles', 'id'],
      ]
      for (const [table, column] of owners) {
        const { error: cleanErr } = await admin.from(table).delete().eq(column, user.id)
        if (cleanErr) console.error(`[delete-account] ${table} cleanup skipped:`, cleanErr.message)
      }
    } catch (cleanupError) {
      console.error('[delete-account] cleanup stage failed (non-fatal):', cleanupError)
    }

    // ---- Stage 4: delete the user from auth.users (PERMANENT) ----
    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id)
    if (deleteError) {
      console.error('[delete-account] Delete error:', deleteError)
      // Dev only: return the REAL GoTrue message so the cause is never
      // hidden behind a generic 500 again.
      const detail = process.env.NODE_ENV !== 'production' ? ` (${deleteError.message})` : ''
      return NextResponse.json({ error: `Could not delete the account${detail}` }, { status: 500 })
    }

    // ---- Stage 5: analytics (after successful delete) ----
    const posthog = getPostHogClient()
    if (posthog) {
      try {
        posthog.capture({
          distinctId: user.id,
          event: 'account_deleted',
          properties: { had_duely_access: user.user_metadata?.hasDuelyAccess === true },
        })
        await posthog.flush()
      } catch {}
    }

    // ---- Stage 6: kill the browser session ----
    try { await supabase.auth.signOut() } catch {}

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    console.error('[delete-account] unexpected:', error)
    return NextResponse.json({ error: 'Could not delete account.' }, { status: 500 })
  }
}