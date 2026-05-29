'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { bookingAPI } from '@/lib/api'
import type { PublicBookingResponse, AppointmentLookupResponse, PaymentIntentResponse } from '@/types'

type BookingResult = PublicBookingResponse | AppointmentLookupResponse

interface BookingSuccessProps {
  result: BookingResult
  hasQrData: boolean
  onReset: () => void
}

function formatVND(amount: number) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount)
}

function formatDateTimeDisplay(isoString: string): string {
  if (!isoString) return ''
  const date = new Date(isoString)
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  const mo = String(date.getMonth() + 1).padStart(2, '0')
  const y = date.getFullYear()
  return `${hh}:${mm} — ${dd}/${mo}/${y}`
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = () => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <button
      type="button"
      onClick={handleCopy}
      className="ml-1 text-xs text-slate-400 hover:text-slate-600 transition-colors"
      aria-label="Copy"
    >
      {copied ? '✓' : '⎘'}
    </button>
  )
}

function VietQRCard({
  intent,
  isPaid,
}: {
  intent: PaymentIntentResponse
  isPaid: boolean
}) {
  if (isPaid) {
    return (
      <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center text-sm text-green-800">
        ✅ Đã xác nhận thanh toán — bạn đã vào <strong>Hàng đợi Ưu tiên</strong>.
      </div>
    )
  }

  if (intent.status === 'expired' || intent.status === 'cancelled') {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center text-sm text-slate-600">
        ⚠️ Yêu cầu thanh toán đã hết hạn. Bạn sẽ được xếp vào hàng đợi thường.
      </div>
    )
  }

  return (
    <div className="border border-blue-100 rounded-xl p-4 space-y-3 bg-blue-50">
      <div className="flex items-start gap-2">
        <span className="text-blue-600 shrink-0 mt-0.5">ℹ️</span>
        <div>
          <p className="text-sm font-bold text-slate-900">Hướng dẫn chuyển khoản giữ chỗ Ưu tiên</p>
          <p className="text-xs text-slate-500 mt-1">
            Chuyển khoản để kích hoạt <strong>Hàng đợi Ưu tiên</strong> — không cần xếp hàng thường khi đến.
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4 bg-white rounded-xl p-3 border border-slate-100">
        {/* VietQR image */}
        <div className="bg-white p-2 rounded-xl border border-slate-200 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={intent.vietqr_url} alt="VietQR" width={140} height={140} className="rounded-lg" />
        </div>

        {/* Bank details */}
        <div className="flex-1 w-full space-y-2 text-xs text-left">
          <div>
            <span className="text-slate-400 block">Ngân hàng</span>
            <span className="font-semibold text-slate-800">MB Bank</span>
          </div>
          <div>
            <span className="text-slate-400 block">Số tài khoản</span>
            <span className="font-bold text-slate-800">{intent.account_number}</span>
            <CopyButton text={intent.account_number} />
          </div>
          <div>
            <span className="text-slate-400 block">Chủ tài khoản</span>
            <span className="font-semibold text-slate-800 uppercase">{intent.account_name}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Số tiền</span>
            <span className="font-bold text-blue-600">{formatVND(intent.amount)}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Nội dung CK</span>
            <span className="font-bold text-red-500 bg-red-50 px-1.5 py-0.5 rounded border border-red-100">
              {intent.memo}
            </span>
            <CopyButton text={intent.memo} />
          </div>
        </div>
      </div>

      <p className="text-xs text-blue-700 bg-blue-100 rounded-lg p-2 leading-relaxed">
        💡 Dùng ứng dụng ngân hàng quét mã QR để hệ thống tự điền Số tài khoản, Số tiền và Nội dung chuyển khoản.
      </p>

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <span className="inline-block w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
        Đang chờ xác nhận thanh toán…
      </div>
    </div>
  )
}

export default function BookingSuccess({ result, hasQrData, onReset }: BookingSuccessProps) {
  const isPriority = result.queue_type === 'PRIORITY'
  const [intent, setIntent] = useState<PaymentIntentResponse | null>(result.payment_intent ?? null)
  const [isPaid, setIsPaid] = useState(result.is_paid)

  const qrBase64 = hasQrData ? (result as PublicBookingResponse).qr_code_base64 : null
  const isQrPlaceholder = !qrBase64 || qrBase64.includes('text/plain')

  const downloadQR = () => {
    if (isQrPlaceholder || !qrBase64) return
    const link = document.createElement('a')
    link.href = qrBase64
    link.download = `kimthanh-checkin-${result.queue_number}.png`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const pollIntent = useCallback(async () => {
    if (!intent || isPaid || intent.status !== 'pending') return
    try {
      const updated = await bookingAPI.getPaymentIntent(intent.intent_id)
      setIntent(updated)
      if (updated.status === 'paid') setIsPaid(true)
    } catch {
      // ignore polling errors silently
    }
  }, [intent, isPaid])

  // Poll every 5 seconds while intent is pending
  useEffect(() => {
    if (!intent || isPaid || intent.status !== 'pending') return
    const id = setInterval(pollIntent, 5000)
    return () => clearInterval(id)
  }, [intent, isPaid, pollIntent])

  return (
    <div className="max-w-[480px] mx-auto text-center p-6">
      <div className="text-5xl mt-8">🎉</div>
      <h1 className="text-2xl font-bold mt-3">Đặt lịch thành công!</h1>
      <p className="text-slate-500 text-sm">Vui lòng có mặt trước 15 phút.</p>

      {/* Queue number card */}
      <div className="mt-6 bg-gradient-to-br from-blue-600 to-blue-700 text-white rounded-3xl p-8">
        <div className="text-xs uppercase tracking-wider opacity-80">Số thứ tự</div>
        <div className="text-7xl font-extrabold mt-2 tracking-tight font-mono">{result.queue_number}</div>
        {isPriority && (
          <span className="mt-3 inline-block bg-amber-400 text-amber-900 px-3 py-1 rounded-full text-xs font-bold">
            ⚡ ƯU TIÊN
          </span>
        )}
      </div>

      {/* Check-in QR */}
      <div className="mt-6 inline-block p-3 bg-white border border-slate-200 rounded-2xl">
        {isQrPlaceholder ? (
          <div className="w-40 h-40 flex items-center justify-center bg-slate-100 rounded-lg text-xs text-slate-500 p-3 text-center">
            Dùng mã <strong className="text-slate-700">{result.booking_id}</strong> để check-in tại quầy
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qrBase64!} alt="Mã QR Check-in" width={160} height={160} className="rounded-lg" />
        )}
        <p className="text-[10px] text-slate-500 mt-1">Mã QR đặt lịch</p>
      </div>

      {/* Appointment info */}
      <div className="mt-6 text-left bg-slate-50 rounded-xl p-4 text-sm space-y-2">
        <div className="flex justify-between">
          <span className="text-slate-500">Bác sĩ</span>
          <span className="font-semibold">BS. {result.doctor_name}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Thời gian</span>
          <span className="font-semibold">{formatDateTimeDisplay(result.scheduled_datetime)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Phí khám</span>
          <span className="font-bold text-blue-700">
            {result.consultation_fee ? formatVND(result.consultation_fee) : 'Miễn phí'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Mã đặt lịch</span>
          <span className="font-semibold flex items-center gap-1">
            {result.booking_id}
            <CopyButton text={result.booking_id} />
          </span>
        </div>
      </div>

      {/* VietQR payment section — only for PRIORITY + unpaid */}
      {isPriority && intent && (
        <div className="mt-6 text-left">
          <VietQRCard intent={intent} isPaid={isPaid} />
        </div>
      )}

      {/* Action buttons */}
      <div className="mt-6 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={isQrPlaceholder}
          onClick={downloadQR}
          className="bg-slate-900 text-white py-3 rounded-lg text-sm font-semibold disabled:opacity-40"
        >
          💾 Lưu ảnh QR
        </button>
        <button
          type="button"
          onClick={onReset}
          className="bg-white border border-slate-300 py-3 rounded-lg text-sm font-semibold text-slate-700"
        >
          Đặt lịch khác
        </button>
      </div>

      <Link href="/" className="block mt-3 text-sm text-blue-600">
        ← Về trang chủ
      </Link>
    </div>
  )
}
