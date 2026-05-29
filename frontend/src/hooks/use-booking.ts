'use client'

import { useQuery, useMutation } from '@tanstack/react-query'
import { bookingAPI } from '@/lib/api'
import { PublicBookingCreate } from '@/types/api'
import { getApiErrorMessage } from '@/lib/api-error'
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

export function useAvailableSlots(doctorId: string, date: string) {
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
    mutationFn: ({ data, turnstileToken }: { data: PublicBookingCreate; turnstileToken?: string }) =>
      bookingAPI.createBooking(data, turnstileToken),
    onSuccess: () => {
      toast.success('Đặt lịch thành công!')
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, 'Có lỗi xảy ra. Vui lòng thử lại.'))
    },
  })
}
