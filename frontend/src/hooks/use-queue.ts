import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { queueAPI } from '@/lib/api'
import { qk } from '@/lib/query-keys'

export function useRoomDisplay(doctorId: string | undefined | null) {
  return useQuery({
    queryKey: doctorId ? qk.queue.roomDisplay(doctorId) : ['__disabled__'],
    queryFn: () => queueAPI.getRoomDisplay(String(doctorId)),
    enabled: !!doctorId,
  })
}

export function useCallNext() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (doctorId: string) => queueAPI.callNext(doctorId),
    onSuccess: (_r, doctorId) => {
      qc.invalidateQueries({ queryKey: qk.queue.roomDisplay(doctorId) })
    },
  })
}

export function useNoShow(doctorId?: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (appointmentId: string) => queueAPI.noShow(appointmentId),
    onSuccess: () => {
      if (doctorId) {
        qc.invalidateQueries({ queryKey: qk.queue.roomDisplay(doctorId) })
      }
      qc.invalidateQueries({ queryKey: qk.appointments.all })
    },
  })
}
