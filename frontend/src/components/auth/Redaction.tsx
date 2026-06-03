'use client'

/**
 * PHI / clinical-data redaction components (RBAC-FE-05).
 *
 * SECONDARY UX only. Per docs/rbac-permission-plan.md §9, the authoritative
 * control is backend response shaping — these components hide fields in the UI
 * for roles that lack the permission, but a determined client could still read
 * the API. Use them to avoid *showing* sensitive fields to, e.g., front-desk
 * staff, while the backend remains the real gate.
 *
 *   <CanViewPHI><span>{patient.diagnosis}</span></CanViewPHI>
 *   <ClinicalField>{record.diagnosis}</ClinicalField>
 *   <RedactedText value={patient.phone} permission={PERMISSIONS.PATIENTS_VIEW_PHI} />
 */

import type { ReactNode } from 'react'
import { usePermission } from '@/hooks/use-permission'
import { PERMISSIONS, type PermissionKey } from '@/lib/permissions'

const MASK = '••••••'

/** Render children only if the user can view PHI; otherwise show a masked placeholder. */
export function CanViewPHI({
  children,
  fallback = <span className="text-slate-400 select-none">{MASK}</span>,
}: {
  children: ReactNode
  fallback?: ReactNode
}) {
  const { can } = usePermission()
  return <>{can(PERMISSIONS.PATIENTS_VIEW_PHI) ? children : fallback}</>
}

/** Render clinical data (diagnosis / prescription) only to roles that can read records. */
export function ClinicalField({
  children,
  fallback = <span className="text-slate-400 select-none">{MASK}</span>,
}: {
  children: ReactNode
  fallback?: ReactNode
}) {
  const { can } = usePermission()
  return <>{can(PERMISSIONS.RECORDS_VIEW) ? children : fallback}</>
}

/**
 * Show `value` when the user holds `permission` (default: view PHI), otherwise a mask.
 * Convenience wrapper for inline text fields.
 */
export function RedactedText({
  value,
  permission = PERMISSIONS.PATIENTS_VIEW_PHI,
  mask = MASK,
}: {
  value: ReactNode
  permission?: PermissionKey
  mask?: string
}) {
  const { can } = usePermission()
  return <>{can(permission) ? value : <span className="text-slate-400 select-none">{mask}</span>}</>
}
