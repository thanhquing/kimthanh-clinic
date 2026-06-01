/**
 * Centralized React Query key factories.
 *
 * Keep keys hierarchical so a single `queryClient.invalidateQueries({ queryKey: qk.patients.all })`
 * can wipe every patient-related cache entry (list + details).
 */
export const qk = {
  auth: {
    me: ['auth', 'me'] as const,
    auditLogs: (params?: Record<string, unknown>) => ['auth', 'audit-logs', params ?? {}] as const,
  },
  patients: {
    all: ['patients'] as const,
    list: (params?: Record<string, unknown>) => ['patients', 'list', params ?? {}] as const,
    detail: (id: string | number) => ['patients', 'detail', String(id)] as const,
    stats: ['patients', 'stats'] as const,
    appointments: (id: string | number) => ['patients', String(id), 'appointments'] as const,
    bills: (id: string | number) => ['patients', String(id), 'bills'] as const,
    documents: (id: string | number) => ['patients', String(id), 'documents'] as const,
  },
  doctors: {
    all: ['doctors'] as const,
    list: (params?: Record<string, unknown>) => ['doctors', 'list', params ?? {}] as const,
    detail: (id: string | number) => ['doctors', 'detail', String(id)] as const,
    appointments: (id: string | number, params?: Record<string, unknown>) =>
      ['doctors', String(id), 'appointments', params ?? {}] as const,
    shifts: (id: string | number) => ['doctors', String(id), 'shifts'] as const,
    stats: (id: string | number, month: string) => ['doctors', String(id), 'stats', month] as const,
  },
  appointments: {
    all: ['appointments'] as const,
    list: (params?: Record<string, unknown>) => ['appointments', 'list', params ?? {}] as const,
    detail: (id: string | number) => ['appointments', 'detail', String(id)] as const,
  },
  bills: {
    all: ['bills'] as const,
    list: (params?: Record<string, unknown>) => ['bills', 'list', params ?? {}] as const,
    detail: (id: string | number) => ['bills', 'detail', String(id)] as const,
    payments: (id: string | number) => ['bills', 'detail', String(id), 'payments'] as const,
    stats: ['bills', 'stats'] as const,
    vietqr: (id: string | number) => ['bills', 'detail', String(id), 'vietqr'] as const,
    paymentStatus: (id: string | number) => ['bills', 'detail', String(id), 'payment-status'] as const,
  },
  inventory: {
    all: ['inventory'] as const,
    // Items (master list with computed stock)
    items: (params?: Record<string, unknown>) => ['inventory', 'items', params ?? {}] as const,
    item: (id: string | number) => ['inventory', 'item', String(id)] as const,
    // Batches per item
    batches: (itemId: string | number) => ['inventory', 'batches', String(itemId)] as const,
    // Movements ledger
    movements: (params?: Record<string, unknown>) => ['inventory', 'movements', params ?? {}] as const,
    movementsCount: (params?: Record<string, unknown>) => ['inventory', 'movements-count', params ?? {}] as const,
    // Aggregates
    stats: ['inventory', 'stats'] as const,
    alerts: (expiryWindowDays?: number) => ['inventory', 'alerts', expiryWindowDays ?? 30] as const,
    // Legacy keys — kept until use-inventory.ts is rewritten in Sprint 2.
    list: (params?: Record<string, unknown>) => ['inventory', 'items', params ?? {}] as const,
    detail: (id: string | number) => ['inventory', 'item', String(id)] as const,
  },
  equipment: {
    all: ['equipment'] as const,
    list: (params?: Record<string, unknown>) => ['equipment', 'list', params ?? {}] as const,
    detail: (id: string | number) => ['equipment', 'detail', String(id)] as const,
  },
  records: {
    all: ['records'] as const,
    list: (params?: Record<string, unknown>) => ['records', 'list', params ?? {}] as const,
    count: (params?: Record<string, unknown>) => ['records', 'count', params ?? {}] as const,
    detail: (id: string | number) => ['records', 'detail', String(id)] as const,
    byPatient: (patientId: string | number) => ['records', 'patient', String(patientId)] as const,
  },
  dashboard: {
    stats: ['dashboard', 'stats'] as const,
    analytics: {
      patientGrowth: ['dashboard', 'analytics', 'patient-growth'] as const,
      revenueTrends: ['dashboard', 'analytics', 'revenue-trends'] as const,
      departmentDistribution: ['dashboard', 'analytics', 'department-distribution'] as const,
      genderDistribution: ['dashboard', 'analytics', 'gender-distribution'] as const,
      ageDistribution: ['dashboard', 'analytics', 'age-distribution'] as const,
      funnel: (params?: Record<string, unknown>) => ['dashboard', 'analytics', 'funnel', params ?? {}] as const,
      revenueByMethod: (params?: Record<string, unknown>) => ['dashboard', 'analytics', 'revenue-by-method', params ?? {}] as const,
      topDoctors: (params?: Record<string, unknown>) => ['dashboard', 'analytics', 'top-doctors', params ?? {}] as const,
      retentionCohort: (params?: Record<string, unknown>) => ['dashboard', 'analytics', 'retention-cohort', params ?? {}] as const,
    },
  },
  queue: {
    roomDisplay: (doctorId: string | number) => ['queue', 'room-display', String(doctorId)] as const,
  },
  booking: {
    specializations: ['booking', 'specializations'] as const,
    doctors: (specialization?: string) => ['booking', 'doctors', specialization ?? ''] as const,
    slots: (doctorId: string, date: string) => ['booking', 'slots', doctorId, date] as const,
  },
  settings: {
    clinic: ['settings', 'clinic'] as const,
    notifications: ['settings', 'notifications'] as const,
  },
  services: {
    all: ['services'] as const,
    list: (params?: Record<string, unknown>) => ['services', 'list', params ?? {}] as const,
  },
} as const
