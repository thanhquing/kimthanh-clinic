'use client'

/**
 * Permission gate (RBAC-FE-04). Renders `children` only if the current user holds
 * the given permission(s). UX-only — the backend re-checks every request.
 *
 *   <Can permission={PERMISSIONS.PATIENTS_CREATE}>
 *     <Button onClick={openAdd}>Thêm bệnh nhân</Button>
 *   </Can>
 *
 * Pass `anyOf` for "holds at least one", or `fallback` to render something when
 * denied (e.g. a disabled state). Default denied render is nothing (hidden).
 */

import type { ReactNode } from 'react'
import { usePermission } from '@/hooks/use-permission'
import type { PermissionKey } from '@/lib/permissions'

interface CanProps {
  permission?: PermissionKey
  anyOf?: PermissionKey[]
  allOf?: PermissionKey[]
  children: ReactNode
  fallback?: ReactNode
}

export function Can({ permission, anyOf, allOf, children, fallback = null }: CanProps) {
  const { can, canAny, canAll } = usePermission()

  let allowed = true
  if (permission) allowed = allowed && can(permission)
  if (anyOf) allowed = allowed && canAny(anyOf)
  if (allOf) allowed = allowed && canAll(allOf)

  return <>{allowed ? children : fallback}</>
}
