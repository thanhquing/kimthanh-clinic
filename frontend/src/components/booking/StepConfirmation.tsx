'use client'

import { useFormContext } from 'react-hook-form'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { TurnstileWidget } from '@/components/ui/turnstile-widget'
import type { BookingFormData } from './BookingWizard'

interface StepConfirmationProps {
  onSubmit: (paymentMethod: 'ONLINE' | 'AT_CLINIC') => void
  isSubmitting: boolean
  turnstileToken: string | null
  onTurnstileToken: (token: string) => void
}

function formatVND(amount: number) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount)
}

function formatDateDisplay(dateStr: string): string {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}

export default function StepConfirmation({ onSubmit, isSubmitting, turnstileToken, onTurnstileToken }: StepConfirmationProps) {
  const { watch } = useFormContext<BookingFormData>()
  const values = watch()

  const genderLabel = { male: 'Nam', female: 'Nữ', other: 'Khác' }[values.patientGender || 'male']

  return (
    <div className="space-y-5" id="step-confirmation">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Xác nhận & Thanh toán</h2>
        <p className="text-sm text-slate-500 mt-1">Kiểm tra kỹ thông tin trước khi xác nhận đặt lịch khám</p>
      </div>

      {/* Summary table */}
      <div className="border border-slate-200 rounded-xl divide-y divide-slate-200">
        <div className="p-3 flex justify-between text-sm">
          <span className="text-slate-500">Bệnh nhân</span>
          <span className="font-semibold text-slate-900">{values.patientFirstName} {values.patientLastName}</span>
        </div>
        <div className="p-3 flex justify-between text-sm">
          <span className="text-slate-500">Số điện thoại</span>
          <span className="font-semibold text-slate-900">{values.patientPhone}</span>
        </div>
        <div className="p-3 flex justify-between text-sm">
          <span className="text-slate-500">Ngày sinh</span>
          <span className="font-semibold text-slate-900">{formatDateDisplay(values.patientDob)} · {genderLabel}</span>
        </div>
        <div className="p-3 flex justify-between text-sm">
          <span className="text-slate-500">Chuyên khoa</span>
          <span className="font-semibold text-slate-900">{values.specialization}</span>
        </div>
        <div className="p-3 flex justify-between text-sm">
          <span className="text-slate-500">Bác sĩ</span>
          <span className="font-semibold text-slate-900">{values.doctorName || 'Bác sĩ bất kỳ (nhanh nhất)'}</span>
        </div>
        <div className="p-3 flex justify-between text-sm">
          <span className="text-slate-500">Thời gian</span>
          <span className="font-semibold text-slate-900">{values.scheduledTime} — {formatDateDisplay(values.scheduledDate)}</span>
        </div>
        {values.symptoms && (
          <div className="p-3 text-sm">
            <span className="text-slate-500 block mb-1">Triệu chứng</span>
            <span className="text-slate-900 italic">"{values.symptoms}"</span>
          </div>
        )}
        <div className="p-3 flex justify-between text-sm">
          <span className="text-slate-500">Phí khám</span>
          <span className="font-bold text-blue-700">
            {values.consultationFee ? formatVND(values.consultationFee) : 'Miễn phí / Chưa có giá'}
          </span>
        </div>
      </div>

      {/* Turnstile verification */}
      <TurnstileWidget
        onSuccess={onTurnstileToken}
        onExpire={() => onTurnstileToken('')}
        onError={() => onTurnstileToken('')}
      />

      {/* Payment buttons */}
      <div className="space-y-3">
        <button
          type="button"
          id="confirm-pay-online"
          disabled={isSubmitting || !turnstileToken}
          onClick={() => onSubmit('ONLINE')}
          className="block w-full bg-green-600 hover:bg-green-700 text-white text-center font-bold py-4 rounded-xl transition-colors disabled:opacity-60"
        >
          🟢 Thanh toán trước — Ưu tiên khám nhanh
        </button>

        <button
          type="button"
          id="confirm-pay-clinic"
          disabled={isSubmitting || !turnstileToken}
          onClick={() => onSubmit('AT_CLINIC')}
          className="block w-full bg-blue-600 hover:bg-blue-700 text-white text-center font-bold py-4 rounded-xl transition-colors disabled:opacity-60"
        >
          🔵 Thanh toán tại phòng khám
        </button>
      </div>

      {isSubmitting && (
        <div className="flex items-center justify-center gap-2 py-2 text-blue-600">
          <LoadingSpinner size="sm" />
          <span className="text-sm font-medium text-slate-600">Đang xử lý đặt lịch...</span>
        </div>
      )}

      <p className="text-xs text-slate-500 text-center">
        Bằng việc xác nhận, bạn đồng ý với điều khoản dịch vụ của KimThanh.
      </p>
    </div>
  )
}
