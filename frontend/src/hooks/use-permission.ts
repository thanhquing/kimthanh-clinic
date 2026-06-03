/**
 * Permission hook (RBAC-FE-01).
 *
 * Reads the current user's `permissions` array (from `useAuth`) and exposes
 * memoized permission checks for components. UX-only — the backend re-checks
 * every request.
 *
 *   const { can } = usePermission()
 *   if (can(PERMISSIONS.BILLING_COLLECT_PAYMENT)) { ... }
 */

import { useCallback, useMemo } from 'react'
import { useAuth } from '@/hooks/use-auth'
import {
  hasPermission,
  hasAnyPermission,
  hasAllPermissions,
  canViewRoute,
  type PermissionKey,
} from '@/lib/permissions'

export interface UsePermissionResult {
  permissions: string[]
  can: (permission: PermissionKey) => boolean
  canAny: (permissions: PermissionKey[]) => boolean
  canAll: (permissions: PermissionKey[]) => boolean
  canRoute: (route: string) => boolean
}

export function usePermission(): UsePermissionResult {
  const { user } = useAuth()

  const can = useCallback(
    (permission: PermissionKey) => hasPermission(user, permission),
    [user],
  )
  const canAny = useCallback(
    (permissions: PermissionKey[]) => hasAnyPermission(user, permissions),
    [user],
  )
  const canAll = useCallback(
    (permissions: PermissionKey[]) => hasAllPermissions(user, permissions),
    [user],
  )
  const canRoute = useCallback(
    (route: string) => canViewRoute(user, route),
    [user],
  )

  const permissions = useMemo(() => user?.permissions ?? [], [user])

  return { permissions, can, canAny, canAll, canRoute }
}
