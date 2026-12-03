import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { CaretakerShell } from '@/components/shells/CaretakerShell'
import { OwnerShell } from '@/components/shells/OwnerShell'
import { usePendingApprovalsCount } from '@/features/approvals/useDiscountRequests'
import { useAuth } from '@/features/auth/AuthContext'
import { usePendingOnboardingCount } from '@/features/checkins/useCheckins'
import { DiscountDecisionAlerts } from '@/features/approvals/DiscountDecisionAlerts'
import { SimpleShell } from '@/features/simple/SimpleShell'
import { useSimpleMode } from '@/features/simple/simpleMode'

/**
 * Simple Mode's frame (no scrolling, big fixed buttons) is only for its own screens: home and /s/...
 * Every other page (Settings, a resident, ...) keeps the normal layout, so it can still scroll.
 */
function useInSimpleShell(base: '/owner' | '/caretaker'): boolean {
  const { isSimpleMode } = useSimpleMode()
  const { pathname } = useLocation()
  const path = pathname.replace(/\/+$/, '')
  return isSimpleMode && (path === base || path.startsWith(`${base}/s/`))
}

export function RoleRedirect() {
  const { session, membership } = useAuth()

  if (!session) {
    return <Navigate to="/login" replace />
  }
  if (!membership) {
    return <Navigate to="/select-org" replace />
  }
  return <Navigate to={membership.role === 'owner' ? '/owner' : '/caretaker'} replace />
}

export function OwnerLayoutRoute() {
  const { session, membership, logout } = useAuth()
  const navigate = useNavigate()
  const approvalsCount = usePendingApprovalsCount()
  const inSimpleShell = useInSimpleShell('/owner')

  if (!session) {
    return <Navigate to="/login" replace />
  }
  if (!membership) {
    return <Navigate to="/select-org" replace />
  }
  if (membership.role !== 'owner') {
    return <Navigate to="/caretaker" replace />
  }

  if (inSimpleShell) {
    return (
      <SimpleShell>
        <Outlet />
      </SimpleShell>
    )
  }

  const switchOrg = session.me.memberships.length > 1 ? () => navigate('/select-org') : undefined

  return (
    <OwnerShell
      orgName={membership.organization_name}
      userName={session.me.full_name}
      onLogout={logout}
      onSwitchOrg={switchOrg}
      badges={{ '/owner/approvals': approvalsCount, '/owner/more': approvalsCount }}
    >
      <Outlet />
    </OwnerShell>
  )
}

export function CaretakerLayoutRoute() {
  const { session, membership, logout } = useAuth()
  const navigate = useNavigate()
  const checkInsCount = usePendingOnboardingCount()
  const inSimpleShell = useInSimpleShell('/caretaker')

  if (!session) {
    return <Navigate to="/login" replace />
  }
  if (!membership) {
    return <Navigate to="/select-org" replace />
  }
  if (membership.role !== 'caretaker') {
    return <Navigate to="/owner" replace />
  }

  if (inSimpleShell) {
    return (
      <SimpleShell>
        <Outlet />
      </SimpleShell>
    )
  }

  const switchOrg = session.me.memberships.length > 1 ? () => navigate('/select-org') : undefined

  return (
    <CaretakerShell
      orgName={membership.organization_name}
      userName={session.me.full_name}
      onLogout={logout}
      onSwitchOrg={switchOrg}
      badges={{ '/caretaker/check-ins': checkInsCount, '/caretaker/more': checkInsCount }}
    >
      <DiscountDecisionAlerts />
      <Outlet />
    </CaretakerShell>
  )
}
