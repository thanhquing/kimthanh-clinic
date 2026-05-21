'use client'

import { motion } from 'framer-motion'
import { CheckCircle2, Download, RefreshCw, AlertCircle, Copy, Check } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import toast from 'react-hot-toast'

interface BookingSuccessProps {
  result: {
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
  onReset: () => void
}

function formatVND(amount: number) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount)
}

function formatDateTimeDisplay(isoString: string): string {
  if (!isoString) return ''
  const date = new Date(isoString)
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const y = date.getFullYear()
  return `${hours}:${minutes} - ${d}/${m}/${y}`
}

export default function BookingSuccess({ result, onReset }: BookingSuccessProps) {
  const [copiedText, setCopiedText] = useState('')

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    setCopiedText(text)
    toast.success(`Đã sao chép ${label}`)
    setTimeout(() => setCopiedText(''), 2000)
  }

  const downloadQR = () => {
    if (!result.qr_code_base64 || result.qr_code_base64.includes('text/plain')) {
      toast.error('Không tìm thấy mã QR hợp lệ để tải xuống.')
      return
    }
    const link = document.createElement('a')
    link.href = result.qr_code_base64
    link.download = `kimthanh-checkin-${result.queue_number}.png`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success('Đang tải mã QR check-in...')
  }

  const isPriority = result.queue_type === 'PRIORITY'
  const isQrPlaceholder = result.qr_code_base64.includes('text/plain')

  // Generate dynamic VietQR url using free vietqr.io API
  const bankId = 'MB' // MB Bank
  const accountNumber = '1902888888888'
  const accountName = 'PHONG KHAM DA KHOA KIM THANH'
  const vietQRUrl = `https://img.vietqr.io/image/${bankId}-${accountNumber}-print.png?amount=${Math.round(result.consultation_fee)}&addInfo=${result.booking_id}&accountName=${encodeURIComponent(accountName)}`

  return (
    <div className="space-y-6 animate-fade-in max-w-lg mx-auto py-2">
      {/* Checkmark Animation Header */}
      <div className="flex flex-col items-center text-center space-y-2">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 15 }}
          className="text-green-500"
          style={{ color: 'rgb(var(--accent))' }}
        >
          <CheckCircle2 size={64} strokeWidth={1.5} />
        </motion.div>
        <h1 className="text-2xl font-bold" style={{ color: 'rgb(var(--foreground))' }}>
          Đặt lịch khám thành công!
        </h1>
        <p className="text-sm px-4" style={{ color: 'rgb(var(--muted-foreground))' }}>
          Lịch hẹn của bạn đã được ghi nhận trên hệ thống của KimThanh Clinic.
        </p>
      </div>

      {/* Main Ticket Card */}
      <div
        className="p-6 rounded-3xl border relative overflow-hidden"
        style={{
          backgroundColor: 'rgb(var(--card))',
          borderColor: 'rgb(var(--border))',
          boxShadow: 'var(--shadow-md)',
        }}
      >
        {/* Decorative Ticket Side Cuts */}
        <div className="absolute top-1/2 -left-3 w-6 h-6 rounded-full border" style={{ backgroundColor: 'rgb(var(--muted))', borderColor: 'rgb(var(--border))', transform: 'translateY(-50%)' }} />
        <div className="absolute top-1/2 -right-3 w-6 h-6 rounded-full border" style={{ backgroundColor: 'rgb(var(--muted))', borderColor: 'rgb(var(--border))', transform: 'translateY(-50%)' }} />

        {/* Ticket Header */}
        <div className="flex flex-col items-center pb-4 border-b border-dashed" style={{ borderColor: 'rgb(var(--border))' }}>
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'rgb(var(--muted-foreground))' }}>
            Số thứ tự của bạn
          </span>
          <span className="text-4xl font-extrabold mt-1 tracking-tight" style={{ color: 'rgb(var(--primary))' }}>
            {result.queue_number}
          </span>
          <div className="mt-2 flex gap-2">
            <span
              className="text-xs font-bold px-3 py-1 rounded-full"
              style={{
                backgroundColor: isPriority ? 'rgb(var(--accent) / 0.1)' : 'rgb(var(--muted))',
                color: isPriority ? 'rgb(var(--accent))' : 'rgb(var(--muted-foreground))',
              }}
            >
              {isPriority ? 'Hàng đợi Ưu tiên' : 'Hàng đợi Thường'}
            </span>
            <span
              className="text-xs font-medium px-3 py-1 rounded-full"
              style={{
                backgroundColor: result.is_paid ? 'rgb(var(--accent) / 0.1)' : 'rgb(var(--health-warning) / 0.1)',
                color: result.is_paid ? 'rgb(var(--accent))' : 'rgb(var(--health-warning))',
              }}
            >
              {result.is_paid ? 'Đã thanh toán phí' : 'Chưa đóng phí'}
            </span>
          </div>
        </div>

        {/* Ticket Body Details */}
        <div className="grid grid-cols-2 gap-4 py-5 text-sm">
          <div>
            <span className="text-xs" style={{ color: 'rgb(var(--muted-foreground))' }}>Mã đặt lịch (ID)</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="font-semibold" style={{ color: 'rgb(var(--foreground))' }}>{result.booking_id}</span>
              <button
                type="button"
                onClick={() => handleCopy(result.booking_id, 'mã đặt lịch')}
                className="p-1 hover:bg-slate-100 rounded text-muted-foreground transition-colors"
              >
                {copiedText === result.booking_id ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
              </button>
            </div>
          </div>
          <div>
            <span className="text-xs" style={{ color: 'rgb(var(--muted-foreground))' }}>Bác sĩ khám</span>
            <p className="font-semibold mt-0.5 text-ellipsis overflow-hidden whitespace-nowrap" style={{ color: 'rgb(var(--foreground))' }}>BS. {result.doctor_name}</p>
          </div>
          <div className="col-span-2">
            <span className="text-xs" style={{ color: 'rgb(var(--muted-foreground))' }}>Thời gian khám dự kiến</span>
            <p className="font-semibold mt-0.5" style={{ color: 'rgb(var(--foreground))' }}>{formatDateTimeDisplay(result.scheduled_datetime)}</p>
          </div>
        </div>

        {/* QR Code Check-in Section */}
        <div className="border-t border-dashed pt-5 flex flex-col items-center" style={{ borderColor: 'rgb(var(--border))' }}>
          <span className="text-xs font-semibold uppercase tracking-wider mb-3 text-center" style={{ color: 'rgb(var(--muted-foreground))' }}>
            Mã QR Check-in Nhanh tại Quầy
          </span>
          {isQrPlaceholder ? (
            <div
              className="p-4 rounded-xl border flex flex-col items-center justify-center text-center gap-2 max-w-xs"
              style={{ borderColor: 'rgb(var(--border))', backgroundColor: 'rgb(var(--muted))' }}
            >
              <AlertCircle size={32} className="text-orange-400 shrink-0" />
              <p className="text-xs leading-relaxed" style={{ color: 'rgb(var(--muted-foreground))' }}>
                Hệ thống chưa tạo mã QR trực quan do thiếu thư viện ở máy chủ. Quý khách vẫn dùng mã <strong>{result.booking_id}</strong> để check-in tại quầy lễ tân.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="bg-white p-2.5 rounded-2xl border" style={{ borderColor: 'rgb(var(--border))' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={result.qr_code_base64}
                  alt="Mã QR Check-in"
                  width={140}
                  height={140}
                  className="rounded-lg shadow-sm"
                />
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={downloadQR}
                className="flex items-center gap-1 text-xs py-1"
                style={{ color: 'rgb(var(--primary))' }}
              >
                <Download size={12} />
                Lưu mã QR về máy
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Online Payment Bank Transfer VietQR Box */}
      {isPriority && !result.is_paid && (
        <div
          className="p-5 rounded-3xl border space-y-4"
          style={{
            backgroundColor: 'rgb(var(--card))',
            borderColor: 'rgb(var(--accent) / 0.3)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="flex items-start gap-3">
            <AlertCircle size={20} className="mt-0.5 text-blue-600 shrink-0" style={{ color: 'rgb(var(--primary))' }} />
            <div>
              <h3 className="font-bold text-sm" style={{ color: 'rgb(var(--foreground))' }}>
                Hướng dẫn chuyển khoản giữ chỗ Ưu tiên
              </h3>
              <p className="text-xs mt-1 leading-relaxed" style={{ color: 'rgb(var(--muted-foreground))' }}>
                Quý khách vui lòng thanh toán phí khám trước để được kích hoạt trạng thái <strong>Hàng đợi Ưu tiên</strong> (không phải xếp hàng thường khi đến nơi).
              </p>
            </div>
          </div>

          {/* VietQR Display & Text Details */}
          <div className="flex flex-col md:flex-row items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
            <div className="bg-white p-2 rounded-xl shrink-0 border border-slate-200 shadow-sm flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={vietQRUrl}
                alt="VietQR Payment Code"
                width={150}
                height={150}
                className="rounded-lg"
              />
            </div>
            <div className="flex-1 w-full space-y-2.5 text-xs text-left">
              <div>
                <span className="text-slate-400 block font-medium">Ngân hàng</span>
                <span className="font-semibold text-slate-800">MB Bank (Ngân hàng Quân Đội)</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Số tài khoản</span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="font-bold text-sm text-slate-800">{accountNumber}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(accountNumber, 'số tài khoản')}
                    className="p-0.5 hover:bg-slate-200 rounded text-muted-foreground transition-colors"
                  >
                    {copiedText === accountNumber ? <Check size={10} className="text-green-500" /> : <Copy size={10} />}
                  </button>
                </div>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Chủ tài khoản</span>
                <span className="font-semibold text-slate-800 uppercase">{accountName}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Số tiền chuyển</span>
                <span className="font-bold text-sm text-blue-600" style={{ color: 'rgb(var(--primary))' }}>
                  {formatVND(result.consultation_fee)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Nội dung chuyển khoản (Memo)</span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="font-bold text-sm text-red-500 bg-red-50 px-1.5 py-0.5 rounded border border-red-100">{result.booking_id}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(result.booking_id, 'nội dung chuyển khoản')}
                    className="p-0.5 hover:bg-slate-200 rounded text-muted-foreground transition-colors"
                  >
                    {copiedText === result.booking_id ? <Check size={10} className="text-green-500" /> : <Copy size={10} />}
                  </button>
                </div>
              </div>
            </div>
          </div>
          
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-xs text-blue-800 leading-relaxed">
            💡 <strong>Mẹo:</strong> Dùng ứng dụng ngân hàng quét mã QR ở trên để hệ thống tự động điền chính xác Số tài khoản, Số tiền và Nội dung chuyển khoản mà không cần nhập tay.
          </div>
        </div>
      )}

      {/* Primary Reset CTA */}
      <div className="flex pt-4">
        <Button
          id="booking-new-btn"
          variant="primary"
          size="lg"
          onClick={onReset}
          className="flex-1 flex items-center justify-center gap-2"
          style={{
            borderRadius: 'var(--radius)',
            minHeight: '48px',
          }}
        >
          <RefreshCw size={16} />
          Đặt lịch khám mới
        </Button>
      </div>
    </div>
  )
}
