'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import BookingSuccess from '@/components/booking/BookingSuccess'
import type { PublicBookingResponse } from '@/types'

export default function BookingSuccessPage() {
  const router = useRouter()
  const [result, setResult] = useState<PublicBookingResponse | null>(null)

  useEffect(() => {
    const raw = sessionStorage.getItem('bookingResult')
    if (!raw) {
      router.replace('/booking')
      return
    }
    try {
      setResult(JSON.parse(raw))
    } catch {
      router.replace('/booking')
    }
  }, [router])

  const handleReset = () => {
    sessionStorage.removeItem('bookingResult')
    router.push('/booking')
  }

  if (!result) return null

  return <BookingSuccess result={result} onReset={handleReset} />
}
