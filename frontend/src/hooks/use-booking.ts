'use client'

import { useQuery, useMutation } from '@tanstack/react-query'
import { bookingAPI } from '@/lib/api'
import toast from 'react-hot-toast'

export function useSpecializations() {
  return useQuery({
    queryKey: ['public', 'specializations'],
    queryFn: bookingAPI.getSpecializations,
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

export function usePublicDoctors(specialization?: string) {
  return useQuery({
    queryKey: ['public', 'doctors', specialization],
    queryFn: () => bookingAPI.getDoctors(specialization),
    enabled: !!specialization,
    staleTime: 5 * 60 * 1000,
  })
}

export function useAvailableSlots(doctorId: number, date: string) {
  return useQuery({
    queryKey: ['public', 'slots', doctorId, date],
    queryFn: () => bookingAPI.getAvailableSlots(doctorId, date),
    enabled: !!doctorId && !!date,
    staleTime: 60 * 1000, // 1 minute - slots change frequently
  })
}

export function useLookupPatient() {
  return useMutation({
    mutationFn: (phone: string) => bookingAPI.lookupPatient(phone),
    onError: () => {
      // Don't show error toast for lookup - patient may not exist yet
    },
  })
}

export function useCreateBooking() {
  return useMutation({
    mutationFn: (data: any) => bookingAPI.createBooking(data),
    onSuccess: () => {
      toast.success('Đặt lịch thành công!')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.detail || 'Có lỗi xảy ra. Vui lòng thử lại.'
      toast.error(message)
    },
  })
}
