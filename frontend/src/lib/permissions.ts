/**
 * RBAC permission utilities (RBAC-FE-01).
 *
 * Mirrors the backend permission keys in `backend/core/permissions.py`. The
 * authoritative source of a user's permissions is the `permissions: string[]`
 * array returned by `/auth/me` and login (RBAC-04) — these helpers only READ
 * that array. They are UX-only: the backend always re-checks on every request.
 */

import type { User } from '@/types'
import { ROUTES } from '@/lib/constants'

/** Canonical role values — single source of truth, kept in sync with backend ROLE_* . */
export const ROLES = {
  ADMIN: 'admin',
  DOCTOR: 'doctor',
  NURSE: 'nurse',
  RECEPTIONIST: 'receptionist',
  STAFF: 'staff',
  SUPER_OWNER: 'super_owner',
} as const

export type Role = (typeof ROLES)[keyof typeof ROLES]

/** Canonical permission keys — keep in sync with backend/core/permissions.py. */
export const PERMISSIONS = {
  // Dashboard / navigation
  DASHBOARD_VIEW: 'dashboard.view',
  ANALYTICS_VIEW: 'analytics.view',

  // Patients
  PATIENTS_VIEW: 'patients.view',
  PATIENTS_VIEW_PHI: 'patients.view_phi',
  PATIENTS_CREATE: 'patients.create',
  PATIENTS_UPDATE: 'patients.update',
  PATIENTS_DELETE: 'patients.delete',
  PATIENT_DOCUMENTS_VIEW: 'patient_documents.view',
  PATIENT_DOCUMENTS_UPLOAD: 'patient_documents.upload',
  PATIENT_DOCUMENTS_DELETE: 'patient_documents.delete',

  // Appointments & queue
  APPOINTMENTS_VIEW: 'appointments.view',
  APPOINTMENTS_CREATE: 'appointments.create',
  APPOINTMENTS_UPDATE: 'appointments.update',
  APPOINTMENTS_CANCEL: 'appointments.cancel',
  APPOINTMENTS_DELETE: 'appointments.delete',
  APPOINTMENTS_CHECK_IN: 'appointments.check_in',
  CHECKIN_USE: 'checkin.use',
  QUEUE_VIEW: 'queue.view',
  QUEUE_CALL_NEXT: 'queue.call_next',
  QUEUE_MARK_NO_SHOW: 'queue.mark_no_show',

  // Consultation & medical records
  CONSULTATION_USE: 'consultation.use',
  RECORDS_VIEW: 'records.view',
  RECORDS_CREATE: 'records.create',
  RECORDS_UPDATE: 'records.update',
  RECORDS_DELETE: 'records.delete',
  PRESCRIPTIONS_CREATE: 'prescriptions.create',
  PRESCRIPTIONS_PRINT: 'prescriptions.print',

  // Doctors
  DOCTORS_VIEW: 'doctors.view',
  DOCTORS_MANAGE: 'doctors.manage',

  // Billing
  BILLING_VIEW: 'billing.view',
  BILLING_CREATE: 'billing.create',
  BILLING_UPDATE: 'billing.update',
  BILLING_COLLECT_PAYMENT: 'billing.collect_payment',
  BILLING_REFUND: 'billing.refund',
  BILLING_DELETE: 'billing.delete',
  BILLING_REPORTS_VIEW: 'billing.reports.view',

  // Inventory / drugs / equipment
  DRUGS_VIEW: 'drugs.view',
  DRUGS_MANAGE: 'drugs.manage',
  INVENTORY_VIEW: 'inventory.view',
  INVENTORY_CREATE_ITEM: 'inventory.create_item',
  INVENTORY_RECEIVE_STOCK: 'inventory.receive_stock',
  INVENTORY_DISPENSE: 'inventory.dispense',
  INVENTORY_ADJUST_STOCK: 'inventory.adjust_stock',
  INVENTORY_WRITEOFF_EXPIRED: 'inventory.writeoff_expired',
  EQUIPMENT_VIEW: 'equipment.view',
  EQUIPMENT_MANAGE: 'equipment.manage',

  // Settings / services / users / audit
  SETTINGS_VIEW_CLINIC: 'settings.view_clinic',
  SETTINGS_UPDATE_CLINIC: 'settings.update_clinic',
  SETTINGS_VIEW_NOTIFICATIONS: 'settings.view_notifications',
  SETTINGS_UPDATE_NOTIFICATIONS: 'settings.update_notifications',
  SERVICES_VIEW: 'services.view',
  SERVICES_MANAGE: 'services.manage',
  USERS_VIEW: 'users.view',
  USERS_CREATE: 'users.create',
  USERS_UPDATE: 'users.update',
  USERS_DELETE: 'users.delete',
  AUDIT_VIEW: 'audit.view',
  AUDIT_EXPORT: 'audit.export',

  // Platform owner (OWNER-01 — future-ready; owner.* never granted to clinic roles)
  OWNER_DASHBOARD_VIEW: 'owner.dashboard.view',
  OWNER_CLINICS_VIEW: 'owner.clinics.view',
  OWNER_CLINICS_CREATE: 'owner.clinics.create',
  OWNER_CLINICS_UPDATE: 'owner.clinics.update',
  OWNER_SUBSCRIPTIONS_MANAGE: 'owner.subscriptions.manage',
  OWNER_INVOICES_MANAGE: 'owner.invoices.manage',
  OWNER_AUDIT_VIEW: 'owner.audit.view',
} as const

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS]

/**
 * Dashboard route -> permission required to open it.
 *
 * Longest-prefix match: a path is allowed if its most specific matching prefix
 * grants access (see `permissionForRoute`). Routes not listed here require only
 * authentication.
 */
export const ROUTE_PERMISSIONS: Record<string, PermissionKey> = {
  [ROUTES.DASHBOARD]: PERMISSIONS.DASHBOARD_VIEW,
  [ROUTES.ANALYTICS]: PERMISSIONS.ANALYTICS_VIEW,
  [ROUTES.PATIENTS]: PERMISSIONS.PATIENTS_VIEW,
  [ROUTES.APPOINTMENTS]: PERMISSIONS.APPOINTMENTS_VIEW,
  [ROUTES.CHECKIN]: PERMISSIONS.CHECKIN_USE,
  [ROUTES.CONSULTATION]: PERMISSIONS.CONSULTATION_USE,
  [ROUTES.BILLING]: PERMISSIONS.BILLING_VIEW,
  [ROUTES.INVENTORY]: PERMISSIONS.INVENTORY_VIEW,
  [ROUTES.RECORDS]: PERMISSIONS.RECORDS_VIEW,
  [ROUTES.DOCTORS]: PERMISSIONS.DOCTORS_VIEW,
  [ROUTES.AUDIT_LOGS]: PERMISSIONS.AUDIT_VIEW,
  // Settings hub is viewable by anyone who can read clinic settings; the
  // write-only sub-pages (users, clinic, notifications, services) are gated
  // more tightly below.
  [ROUTES.SETTINGS]: PERMISSIONS.SETTINGS_VIEW_CLINIC,
  [ROUTES.SETTINGS_USERS]: PERMISSIONS.USERS_VIEW,
  [ROUTES.SETTINGS_CLINIC]: PERMISSIONS.SETTINGS_UPDATE_CLINIC,
  [ROUTES.SETTINGS_NOTIFICATIONS]: PERMISSIONS.SETTINGS_VIEW_NOTIFICATIONS,
  [ROUTES.SETTINGS_SERVICES]: PERMISSIONS.SERVICES_MANAGE,

  // Platform-owner area (OWNER-01+) — owner.* keys never granted to clinic roles.
  [ROUTES.OWNER]: PERMISSIONS.OWNER_DASHBOARD_VIEW,
  [ROUTES.OWNER_CLINICS]: PERMISSIONS.OWNER_CLINICS_VIEW,
  [ROUTES.OWNER_SUBSCRIPTIONS]: PERMISSIONS.OWNER_SUBSCRIPTIONS_MANAGE,
  [ROUTES.OWNER_BILLING]: PERMISSIONS.OWNER_INVOICES_MANAGE,
  [ROUTES.OWNER_AUDIT_LOGS]: PERMISSIONS.OWNER_AUDIT_VIEW,
}

/** True if the user is the platform owner (OWNER-01) — used to route them to /owner. */
export function isPlatformOwner(user: User | null | undefined): boolean {
  return user?.role === ROLES.SUPER_OWNER
}

function permissionList(user: User | null | undefined): string[] {
  return user?.permissions ?? []
}

/** True if `user` holds `permission`. */
export function hasPermission(
  user: User | null | undefined,
  permission: PermissionKey,
): boolean {
  return permissionList(user).includes(permission)
}

/** True if `user` holds at least one of `permissions`. */
export function hasAnyPermission(
  user: User | null | undefined,
  permissions: PermissionKey[],
): boolean {
  const owned = permissionList(user)
  return permissions.some((p) => owned.includes(p))
}

/** True if `user` holds every one of `permissions`. */
export function hasAllPermissions(
  user: User | null | undefined,
  permissions: PermissionKey[],
): boolean {
  const owned = permissionList(user)
  return permissions.every((p) => owned.includes(p))
}

/**
 * Permission required to open `route`, or null if the route only requires auth.
 * Uses longest-prefix matching so e.g. `/dashboard/settings/users` resolves to
 * the users permission rather than the generic settings one.
 */
export function permissionForRoute(route: string): PermissionKey | null {
  const match = Object.keys(ROUTE_PERMISSIONS)
    .filter((prefix) => route === prefix || route.startsWith(prefix + '/'))
    .sort((a, b) => b.length - a.length)[0]
  return match ? ROUTE_PERMISSIONS[match] : null
}

/** True if `user` may open `route`. Routes with no mapped permission need only auth. */
export function canViewRoute(user: User | null | undefined, route: string): boolean {
  const required = permissionForRoute(route)
  return required === null || hasPermission(user, required)
}
