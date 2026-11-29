import { redirect } from 'next/navigation'
import { WelcomeClient } from './welcome-client'

export default function WelcomePage({
  searchParams,
}: {
  searchParams: { success?: string }
}) {
  // Accept ?success=true or ?success=1
  // If your provider sends a different param (e.g. ?status=paid), change this line.
  const success = searchParams.success === 'true' || searchParams.success === '1'

  if (!success) {
    redirect('/')
  }

  return <WelcomeClient />
}