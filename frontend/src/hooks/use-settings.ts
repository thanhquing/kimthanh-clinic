import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  settingsAPI,
  servicesAPI,
  type ClinicSettings,
  type ClinicSettingsUpdate,
  type NotificationConfig,
  type NotificationConfigUpdate,
  type Service,
  type ServiceCreate,
  type ServiceUpdate,
} from '@/lib/api'
import { qk } from '@/lib/query-keys'
import { getApiErrorMessage } from '@/lib/api-error'

// ── Clinic ──────────────────────────────────────────────────────────────

export function useClinicSettings() {
  return useQuery<ClinicSettings>({
    queryKey: qk.settings.clinic,
    queryFn: () => settingsAPI.getClinic(),
    staleTime: 60_000,
  })
}

export function useUpdateClinicSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: ClinicSettingsUpdate) => settingsAPI.updateClinic(data),
    onSuccess: (row) => {
      qc.setQueryData(qk.settings.clinic, row)
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Cập nhật thất bại'))
    },
  })
}

// ── Notifications ───────────────────────────────────────────────────────

export function useNotificationConfig(enabled = true) {
  return useQuery<NotificationConfig>({
    queryKey: qk.settings.notifications,
    queryFn: () => settingsAPI.getNotifications(),
    enabled,
    retry: false,
    staleTime: 60_000,
  })
}

export function useUpdateNotificationConfig() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: NotificationConfigUpdate) => settingsAPI.updateNotifications(data),
    onSuccess: (row) => {
      qc.setQueryData(qk.settings.notifications, row)
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Cập nhật thất bại'))
    },
  })
}

// ── Services ────────────────────────────────────────────────────────────

export function useServices(params?: { q?: string; is_active?: boolean }) {
  return useQuery<Service[]>({
    queryKey: qk.services.list(params as Record<string, unknown> | undefined),
    queryFn: () => servicesAPI.list(params),
    staleTime: 60_000,
  })
}

export function useCreateService() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: ServiceCreate) => servicesAPI.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.services.all }),
  })
}

export function useUpdateService() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: ServiceUpdate }) => servicesAPI.update(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.services.all }),
  })
}

export function useDeleteService() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => servicesAPI.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.services.all }),
  })
}
