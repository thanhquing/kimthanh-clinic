import { useQuery } from '@tanstack/react-query'
import { analyticsAPI, authAPI, dashboardAPI } from '@/lib/api'
import { qk } from '@/lib/query-keys'
import type { ChartData, DashboardStats } from '@/types/api'
import type { AuditLog } from '@/types'

export function useDashboardStats() {
  return useQuery<DashboardStats>({
    queryKey: qk.dashboard.stats,
    queryFn: () => dashboardAPI.getStats(),
  })
}

export function usePatientGrowth() {
  return useQuery<ChartData[]>({
    queryKey: qk.dashboard.analytics.patientGrowth,
    queryFn: () => analyticsAPI.getPatientGrowth(),
  })
}

export function useRevenueTrends() {
  return useQuery<ChartData[]>({
    queryKey: qk.dashboard.analytics.revenueTrends,
    queryFn: () => analyticsAPI.getRevenueTrends(),
  })
}

export function useDepartmentDistribution() {
  return useQuery<ChartData[]>({
    queryKey: qk.dashboard.analytics.departmentDistribution,
    queryFn: () => analyticsAPI.getDepartmentDistribution(),
  })
}

export function useGenderDistribution() {
  return useQuery<ChartData[]>({
    queryKey: qk.dashboard.analytics.genderDistribution,
    queryFn: () => analyticsAPI.getGenderDistribution(),
  })
}

export function useAgeDistribution() {
  return useQuery<ChartData[]>({
    queryKey: qk.dashboard.analytics.ageDistribution,
    queryFn: () => analyticsAPI.getAgeGroupDistribution(),
  })
}

export function useRecentActivity(limit = 4) {
  return useQuery<AuditLog[]>({
    queryKey: qk.auth.auditLogs({ limit }),
    queryFn: () => authAPI.getAuditLogs({ limit }),
    staleTime: 30_000,
    retry: false,  // admin-only endpoint — fail silently for non-admin users
  })
}
