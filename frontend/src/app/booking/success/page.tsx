'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import BookingSuccess from '@/components/booking/BookingSuccess'
import { bookingAPI } from '@/lib/api'
import type { PublicBookingResponse, AppointmentLookupResponse } from '@/types'

type SuccessData = PublicBookingResponse | AppointmentLookupResponse

function isFullResult(data: SuccessData): data is PublicBookingResponse {
  return 'qr_code_base64' in data
}

export default function BookingSuccessPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [result, setResult] = useState<SuccessData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const codeFromUrl = searchParams.get('code')

    // 1. Try sessionStorage first (just came from booking wizard)
    const raw = sessionStorage.getItem('bookingResult')
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as PublicBookingResponse
        setResult(parsed)
        setLoading(false)
        return
      } catch {
        sessionStorage.removeItem('bookingResult')
      }
    }

    // 2. Fetch from BE using ?code= (page refresh or shared link)
    if (codeFromUrl) {
      bookingAPI.getAppointment(codeFromUrl)
        .then((data) => setResult(data))
        .catch(() => router.replace('/booking'))
        .finally(() => setLoading(false))
      return
    }

    // No data anywhere — redirect back
    router.replace('/booking')
  }, [router, searchParams])

  const handleReset = () => {
    sessionStorage.removeItem('bookingResult')
    router.push('/booking')
  }

  if (loading) return null
  if (!result) return null

  return (
    <BookingSuccess
      result={result}
      hasQrData={isFullResult(result)}
      onReset={handleReset}
    />
  )
}
