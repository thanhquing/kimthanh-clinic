'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import BookingSuccess from '@/components/booking/BookingSuccess'

type BookingResult = {
  success: boolean
  booking_id: string
  queue_number: string
  queue_type: string
  doctor_name: string
  scheduled_datetime: string
  consultation_fee: number
  is_paid: boolean
  qr_code_base64: string
}

export default function BookingSuccessPage() {
  const router = useRouter()
  const [result, setResult] = useState<BookingResult | null>(null)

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

  return (
    <div className="px-5 py-6">
      <BookingSuccess result={result} onReset={handleReset} />
    </div>
  )
}
