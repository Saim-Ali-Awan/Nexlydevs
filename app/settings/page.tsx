'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from '@/components/ui/toast'
import { Loader2, AlertTriangle, User, Lock, ShieldAlert, CreditCard } from 'lucide-react'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'

type Tab = 'profile' | 'billing' | 'security' | 'danger'

const TABS = [
  { id: 'profile' as Tab, label: 'Profile', icon: User },
  { id: 'billing' as Tab, label: 'Billing', icon: CreditCard },
  { id: 'security' as Tab, label: 'Security', icon: Lock },
  { id: 'danger' as Tab, label: 'Danger', icon: ShieldAlert },
]

type SubStatus =
  | 'loading'
  | 'active'
  | 'inactive'
  | 'cancelling'
  | 'resuming'
  | 'canceling_now'

export default function SettingsPage() {
  const router = useRouter()
  const supabase = createClient()

  const [activeTab, setActiveTab] = React.useState<Tab>('profile')
  const [userEmail, setUserEmail] = React.useState('')
  const [loading, setLoading] = React.useState(true)
  const [isAuthenticated, setIsAuthenticated] = React.useState(false)
  const [isOAuthUser, setIsOAuthUser] = React.useState(false)

  // Subscription State
  const [subStatus, setSubStatus] = React.useState<SubStatus>('loading')
  const [cancelAtPeriodEnd, setCancelAtPeriodEnd] = React.useState(false)
  const [billingDialogOpen, setBillingDialogOpen] = React.useState(false)
  const [cancelNowDialogOpen, setCancelNowDialogOpen] = React.useState(false)

  // Profile State
  const [firstName, setFirstName] = React.useState('')
  const [lastName, setLastName] = React.useState('')
  const [isUpdatingProfile, setIsUpdatingProfile] = React.useState(false)

  // Security State
  const [newPassword, setNewPassword] = React.useState('')
  const [isUpdatingPassword, setIsUpdatingPassword] = React.useState(false)

  // Delete State
  const [isDeleting, setIsDeleting] = React.useState(false)
  const [confirmEmail, setConfirmEmail] = React.useState('')
  const [dialogOpen, setDialogOpen] = React.useState(false)

  React.useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      setIsAuthenticated(true)
      setUserEmail(user.email || '')
      setFirstName(user.user_metadata?.first_name || '')
      setLastName(user.user_metadata?.last_name || '')

      const hasEmailIdentity = user.identities?.some((identity: { provider: string }) => identity.provider === 'email')
      setIsOAuthUser(!hasEmailIdentity)

      setLoading(false)
      checkSubscriptionStatus()
    }
    getUser()
  }, [supabase, router])

  const checkSubscriptionStatus = async () => {
    try {
      const res = await fetch('/api/subscription/status')
      const data = await res.json()

      if (data.error) {
        setSubStatus('inactive')
        return
      }

      setSubStatus(data.isSubscribed ? 'active' : 'inactive')
      setCancelAtPeriodEnd(data.cancelAtPeriodEnd || false)
    } catch (err) {
      console.error("Failed to fetch status", err)
      setSubStatus('inactive')
    }
  }

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsUpdatingProfile(true)
    try {
      const newFullName = `${firstName.trim()} ${lastName.trim()}`.trim()
      const { error } = await supabase.auth.updateUser({
        data: {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          full_name: newFullName
        }
      })
      if (error) throw error

      toast.add({ type: 'success', title: 'Profile updated successfully' })
      router.refresh()
    } catch (err: any) {
      toast.add({ type: 'error', title: 'Error', description: err.message })
    } finally {
      setIsUpdatingProfile(false)
    }
  }

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 8) {
      return toast.add({ type: 'error', title: 'Password too short', description: 'Must be at least 8 characters.' })
    }
    setIsUpdatingPassword(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error

      toast.add({ type: 'success', title: 'Password updated successfully', description: 'You can now log in using this password.' })
      setNewPassword('')
    } catch (err: any) {
      toast.add({ type: 'error', title: 'Error updating password', description: err.message })
    } finally {
      setIsUpdatingPassword(false)
    }
  }

  // Cancel at the end of the current billing period
  const handleCancelSubscription = async () => {
    setSubStatus('cancelling')
    try {
      const res = await fetch('/api/subscription/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel' }),
      })
      const data = await res.json()

      if (!res.ok) throw new Error(data.error || 'Failed to cancel subscription')

      setCancelAtPeriodEnd(true)
      await checkSubscriptionStatus()
      setBillingDialogOpen(false)
      toast.add({
        type: 'success',
        title: 'Subscription Cancelling',
        description: 'Your subscription will end at the end of the current billing period. You can resume it or cancel it immediately at any time before then.'
      })
    } catch (err: any) {
      toast.add({ type: 'error', title: 'Error', description: err.message })
      setSubStatus('active')
    }
  }

  // Remove the scheduled cancellation and keep renewing
  const handleResumeSubscription = async () => {
    setSubStatus('resuming')
    try {
      const res = await fetch('/api/subscription/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reactivate' }),
      })
      const data = await res.json()

      if (!res.ok) throw new Error(data.error || 'Failed to resume subscription')

      setCancelAtPeriodEnd(false)
      await checkSubscriptionStatus()
      toast.add({ type: 'success', title: 'Subscription Resumed', description: 'Your subscription will continue to renew as normal.' })
    } catch (err: any) {
      toast.add({ type: 'error', title: 'Error', description: err.message })
      setSubStatus('active')
    }
  }

  // Fully end the subscription IMMEDIATELY (no access after this —
  // the user must resubscribe from the pricing page to regain access)
  const handleCancelNow = async () => {
    setSubStatus('canceling_now')
    try {
      const res = await fetch('/api/subscription/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel_now' }),
      })
      const data = await res.json()

      if (!res.ok) throw new Error(data.error || 'Failed to end subscription')

      setCancelAtPeriodEnd(false)
      setCancelNowDialogOpen(false)
      // Show the "No Active Subscription" state right away so the user is
      // prompted to resubscribe. (The Stripe webhook updates the DB row
      // to 'canceled' in the background.)
      setSubStatus('inactive')
      toast.add({
        type: 'success',
        title: 'Subscription Ended',
        description: 'Your subscription has been fully cancelled with immediate effect. You can resubscribe at any time from the pricing page.'
      })
    } catch (err: any) {
      toast.add({ type: 'error', title: 'Error', description: err.message })
      setSubStatus('active')
    }
  }

  const handleDeleteAccount = async () => {
    if (confirmEmail !== userEmail) return
    setIsDeleting(true)
    try {
      const res = await fetch('/api/account/delete', { method: 'POST' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to delete account')
      }

      // The account is gone on the server, but the browser still holds a
      // valid JWT session (Supabase access tokens live up to 1 hour), which
      // is why the avatar kept showing on the login / signup buttons after
      // deletion. scope: 'local' removes the browser session BEFORE any
      // network request, so it always succeeds — even though the user no
      // longer exists server-side.
      await supabase.auth.signOut({ scope: 'local' })

      toast.add({ type: 'success', title: 'Account deleted permanently' })
      router.push('/')
      router.refresh()
    } catch (err: any) {
      toast.add({ type: 'error', title: 'Error', description: err.message })
      setIsDeleting(false)
    }
  }

  if (loading || !isAuthenticated) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="container mx-auto max-w-6xl py-8 md:py-12 px-4 md:px-8 mt-16 md:mt-20 pb-28 md:pb-12">
      <div className="flex flex-col space-y-8 md:flex-row md:space-y-0 md:space-x-12">

        {/* Desktop Sidebar Navigation */}
        <aside className="hidden md:block w-64 shrink-0">
          <nav className="flex flex-col space-y-1 sticky top-28">
            <h2 className="text-xl font-semibold tracking-tight mb-4 px-3">Settings</h2>

            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? tab.id === 'danger' ? 'bg-destructive/10 text-destructive' : 'bg-secondary text-secondary-foreground'
                    : 'text-muted-foreground hover:bg-secondary/50 hover:text-foreground'
                }`}
              >
                <tab.icon className="h-4 w-4" />
                {tab.id === 'danger' ? 'Danger Zone' : tab.label}
              </button>
            ))}
          </nav>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 max-w-2xl w-full">
          <AnimatePresence mode="wait">

            {/* PROFILE TAB */}
            {activeTab === 'profile' && (
              <motion.div
                key="profile"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="space-y-6"
              >
                <div>
                  <h3 className="text-xl font-medium">Profile</h3>
                  <p className="text-sm text-muted-foreground">Update your personal information.</p>
                </div>
                <div className="h-px bg-border w-full" />
                <form onSubmit={handleUpdateProfile} className="space-y-6">
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input value={userEmail} disabled className="bg-muted max-w-md" />
                    <p className="text-[13px] text-muted-foreground">Your email address is used for login and cannot be changed here.</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md">
                    <div className="space-y-2">
                      <Label htmlFor="firstName">First name</Label>
                      <Input id="firstName" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="John" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="lastName">Last name</Label>
                      <Input id="lastName" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Doe" />
                    </div>
                  </div>
                  <Button type="submit" disabled={isUpdatingProfile}>
                    {isUpdatingProfile && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save Changes
                  </Button>
                </form>
              </motion.div>
            )}

            {/* BILLING TAB */}
            {activeTab === 'billing' && (
              <motion.div
                key="billing"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="space-y-6"
              >
                <div>
                  <h3 className="text-xl font-medium">Billing & Subscription</h3>
                  <p className="text-sm text-muted-foreground">Manage your Duely subscription.</p>
                </div>
                <div className="h-px bg-border w-full" />

                <div className="rounded-xl border border-border p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 min-h-[120px]">

                  {subStatus === 'loading' ? (
                    <div className="flex items-center gap-3 text-muted-foreground">
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span className="text-sm">Checking subscription status...</span>
                    </div>
                  ) : (subStatus === 'active' || subStatus === 'resuming' || subStatus === 'cancelling' || subStatus === 'canceling_now') ? (
                    <>
                      <div className="space-y-1">
                        <h4 className="font-semibold text-lg flex items-center gap-2">
                          Duely Pro
                          {cancelAtPeriodEnd ? (
                            <span className="inline-flex items-center rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400">
                              Cancels Soon
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                              Active
                            </span>
                          )}
                        </h4>
                        <p className="text-sm text-muted-foreground max-w-sm">
                          {cancelAtPeriodEnd
                            ? 'Your subscription is set to cancel at the end of the current billing period. Resume it to keep your access, or end it immediately.'
                            : 'You have full access to the Duely dashboard and all premium features.'}
                        </p>
                      </div>

                      {!cancelAtPeriodEnd ? (
                        /* Still fully active: schedule a cancellation at period end */
                        <Dialog open={billingDialogOpen} onOpenChange={setBillingDialogOpen}>
                          <DialogTrigger
                            render={
                              <Button variant="outline" disabled={subStatus !== 'active'} className="shrink-0 border-destructive/30 text-destructive hover:bg-destructive/10">
                                Unsubscribe
                              </Button>
                            }
                          />
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Unsubscribe from Duely</DialogTitle>
                              <DialogDescription>
                                Are you sure you want to cancel your Duely subscription? You will keep access until the end of your current billing period. Until then, you can resume your subscription or choose to end it immediately.
                              </DialogDescription>
                            </DialogHeader>
                            <DialogFooter className="mt-4">
                              <Button variant="outline" onClick={() => setBillingDialogOpen(false)} disabled={subStatus === 'cancelling'}>
                                Keep Subscription
                              </Button>
                              <Button variant="destructive" onClick={handleCancelSubscription} disabled={subStatus === 'cancelling'}>
                                {subStatus === 'cancelling' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                Confirm Unsubscribe
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                      ) : (
                        /* Cancelling at period end: two options — Resume or Cancel Now */
                        <div className="flex flex-col sm:flex-row gap-3 shrink-0">
                          <Button
                            onClick={handleResumeSubscription}
                            disabled={subStatus === 'resuming'}
                            className="shrink-0"
                          >
                            {subStatus === 'resuming' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                            Resume Subscription
                          </Button>

                          <Dialog open={cancelNowDialogOpen} onOpenChange={setCancelNowDialogOpen}>
                            <DialogTrigger
                              render={
                                <Button variant="destructive" disabled={subStatus === 'canceling_now'} className="shrink-0">
                                  Cancel Now
                                </Button>
                              }
                            />
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>End your subscription immediately?</DialogTitle>
                                <DialogDescription>
                                  This will fully cancel your Duely subscription right away instead of waiting until the end of the billing period. You will lose access to the dashboard immediately and will need to resubscribe from the pricing page to regain access. This action cannot be undone.
                                </DialogDescription>
                              </DialogHeader>
                              <DialogFooter className="mt-4">
                                <Button variant="outline" onClick={() => setCancelNowDialogOpen(false)} disabled={subStatus === 'canceling_now'}>
                                  Keep Until Period End
                                </Button>
                                <Button variant="destructive" onClick={handleCancelNow} disabled={subStatus === 'canceling_now'}>
                                  {subStatus === 'canceling_now' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                  End Subscription Now
                                </Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
                        </div>
                      )}
                    </>
                  ) : (
                    /* No active subscription — user must resubscribe */
                    <>
                      <div className="space-y-1">
                        <h4 className="font-semibold text-lg text-muted-foreground">No Active Subscription</h4>
                        <p className="text-sm text-muted-foreground max-w-sm">
                          You do not have an active subscription to Duely. Resubscribe to a plan to unlock the dashboard and all premium features.
                        </p>
                      </div>
                      <Button onClick={() => router.push('/pricing')} className="shrink-0">
                        View Plans
                      </Button>
                    </>
                  )}
                </div>
              </motion.div>
            )}

            {/* SECURITY TAB */}
            {activeTab === 'security' && (
              <motion.div
                key="security"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="space-y-6"
              >
                <div>
                  <h3 className="text-xl font-medium">Security</h3>
                  <p className="text-sm text-muted-foreground">Manage your password and security settings.</p>
                </div>
                <div className="h-px bg-border w-full" />

                {isOAuthUser && (
                  <div className="bg-secondary/50 border border-border rounded-lg p-4 mb-6 text-sm text-muted-foreground flex gap-3">
                    <AlertTriangle className="h-5 w-5 shrink-0 text-foreground" />
                    <p>
                      You originally signed up using Google or GitHub. You do not have a password set yet. Set a password below so you can also log in using your email address.
                    </p>
                  </div>
                )}

                <form onSubmit={handleUpdatePassword} className="space-y-6 max-w-md">
                  <div className="space-y-2">
                    <Label htmlFor="newPassword">{isOAuthUser ? 'Create Password' : 'Change Password'}</Label>
                    <Input
                      id="newPassword"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password"
                    />
                    <p className="text-[13px] text-muted-foreground">Must be at least 8 characters long.</p>
                  </div>
                  <Button type="submit" disabled={isUpdatingPassword || !newPassword}>
                    {isUpdatingPassword && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {isOAuthUser ? 'Set Password' : 'Update Password'}
                  </Button>
                </form>
              </motion.div>
            )}

            {/* DANGER TAB */}
            {activeTab === 'danger' && (
              <motion.div
                key="danger"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="space-y-6"
              >
                <div>
                  <h3 className="text-xl font-medium text-destructive">Danger Zone</h3>
                  <p className="text-sm text-muted-foreground">Irreversible and destructive actions.</p>
                </div>
                <div className="h-px bg-border w-full" />

                <div className="rounded-xl border border-destructive/30 p-5 md:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-destructive/5">
                  <div className="space-y-1">
                    <h4 className="font-semibold text-foreground">Delete Account</h4>
                    <p className="text-sm text-muted-foreground max-w-sm">
                      Permanently delete your account, data, and all active subscriptions. Your active subscription will be fully cancelled immediately. This action cannot be undone.
                    </p>
                  </div>

                  <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                    <DialogTrigger
                      render={
                        <Button variant="destructive" className="shrink-0 w-full sm:w-auto mt-2 sm:mt-0">
                          Delete Account
                        </Button>
                      }
                    />
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                          <AlertTriangle className="h-5 w-5 text-destructive" />
                          Are you absolutely sure?
                        </DialogTitle>
                        <DialogDescription>
                          This action cannot be undone. This will permanently delete your account, fully cancel any active subscription, and remove all your data from our servers.
                        </DialogDescription>
                      </DialogHeader>

                      <div className="space-y-4 py-4">
                        <p className="text-sm text-muted-foreground">
                          Please type <strong className="text-foreground">{userEmail}</strong> to confirm.
                        </p>
                        <Input
                          placeholder={userEmail}
                          value={confirmEmail}
                          onChange={(e) => setConfirmEmail(e.target.value)}
                        />
                      </div>

                      <DialogFooter className="flex-col sm:flex-row gap-2">
                        <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isDeleting} className="w-full sm:w-auto">
                          Cancel
                        </Button>
                        <Button
                          variant="destructive"
                          disabled={confirmEmail !== userEmail || isDeleting}
                          onClick={handleDeleteAccount}
                          className="w-full sm:w-auto"
                        >
                          {isDeleting ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              Deleting...
                            </>
                          ) : (
                            'Delete Account'
                          )}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Bottom Pill Navigation */}
      <div className="md:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[95%] max-w-md">
        <nav className="flex items-center justify-between p-1.5 bg-background/90 backdrop-blur-xl border border-border/80 rounded-full shadow-2xl">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex-1 flex items-center justify-center gap-2 py-3 px-1 rounded-full text-[13px] font-medium transition-colors ${
                activeTab === tab.id
                  ? tab.id === 'danger' ? 'text-destructive' : 'text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {activeTab === tab.id && (
                <motion.div
                  layoutId="active-pill"
                  className={`absolute inset-0 rounded-full ${
                    tab.id === 'danger' ? 'bg-destructive/10' : 'bg-secondary'
                  }`}
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <tab.icon className="relative z-10 h-4 w-4" />
              <span className="relative z-10 hidden sm:block">{tab.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  )
}