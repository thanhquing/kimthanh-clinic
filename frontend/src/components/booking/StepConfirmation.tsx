'use client'

import { useFormContext } from 'react-hook-form'
import { motion } from 'framer-motion'
import { User, Stethoscope, CreditCard, Clock } from 'lucide-react'
import type { BookingFormData } from './BookingWizard'

interface StepConfirmationProps {
  onSubmit: (paymentMethod: 'ONLINE' | 'AT_CLINIC') => void
  isSubmitting: boolean
}

function formatVND(amount: number) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount)
}

function formatDateDisplay(dateStr: string): string {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-')
  return `${d}/${m}/${y}`
}

export default function StepConfirmation({ onSubmit, isSubmitting }: StepConfirmationProps) {
  const { watch } = useFormContext<BookingFormData>()
  
  const values = watch()
  
  const genderLabel = {
    male: 'Nam',
    female: 'Nữ',
    other: 'Khác',
  }[values.patientGender || 'male']

  return (
    <div className="space-y-6 animate-fade-in" id="step-confirmation">
      {/* Section Title */}
      <div>
        <h2 className="text-xl font-semibold" style={{ color: 'rgb(var(--foreground))' }}>
          Xác nhận đặt lịch
        </h2>
        <p className="text-sm mt-1" style={{ color: 'rgb(var(--muted-foreground))' }}>
          Kiểm tra kỹ thông tin trước khi xác nhận đặt lịch khám
        </p>
      </div>

      {/* Summary Card */}
      <div
        className="p-5 rounded-2xl border space-y-4"
        style={{
          backgroundColor: 'rgb(var(--card))',
          borderColor: 'rgb(var(--border))',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        {/* Patient Section */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase" style={{ color: 'rgb(var(--primary))' }}>
            <User size={14} />
            <span>Thông tin bệnh nhân</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p style={{ color: 'rgb(var(--muted-foreground))' }}>Họ và tên</p>
              <p className="font-semibold mt-0.5" style={{ color: 'rgb(var(--foreground))' }}>
                {values.patientFirstName} {values.patientLastName}
              </p>
            </div>
            <div>
              <p style={{ color: 'rgb(var(--muted-foreground))' }}>Số điện thoại</p>
              <p className="font-semibold mt-0.5" style={{ color: 'rgb(var(--foreground))' }}>
                {values.patientPhone}
              </p>
            </div>
            <div>
              <p style={{ color: 'rgb(var(--muted-foreground))' }}>Ngày sinh</p>
              <p className="font-semibold mt-0.5" style={{ color: 'rgb(var(--foreground))' }}>
                {formatDateDisplay(values.patientDob)}
              </p>
            </div>
            <div>
              <p style={{ color: 'rgb(var(--muted-foreground))' }}>Giới tính</p>
              <p className="font-semibold mt-0.5" style={{ color: 'rgb(var(--foreground))' }}>
                {genderLabel}
              </p>
            </div>
            <div className="col-span-2">
              <p style={{ color: 'rgb(var(--muted-foreground))' }}>Địa chỉ</p>
              <p className="font-semibold mt-0.5" style={{ color: 'rgb(var(--foreground))' }}>
                {values.patientAddress}
              </p>
            </div>
          </div>
        </div>

        <div className="border-t" style={{ borderColor: 'rgb(var(--border))' }} />

        {/* Doctor & Schedule Section */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase" style={{ color: 'rgb(var(--primary))' }}>
            <Stethoscope size={14} />
            <span>Dịch vụ & Lịch khám</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p style={{ color: 'rgb(var(--muted-foreground))' }}>Chuyên khoa</p>
              <p className="font-semibold mt-0.5" style={{ color: 'rgb(var(--foreground))' }}>
                {values.specialization}
              </p>
            </div>
            <div>
              <p style={{ color: 'rgb(var(--muted-foreground))' }}>Bác sĩ khám</p>
              <p className="font-semibold mt-0.5" style={{ color: 'rgb(var(--foreground))' }}>
                {values.doctorName || 'Bác sĩ bất kỳ (nhanh nhất)'}
              </p>
            </div>
            <div>
              <p style={{ color: 'rgb(var(--muted-foreground))' }}>Ngày khám</p>
              <p className="font-semibold mt-0.5" style={{ color: 'rgb(var(--primary))' }}>
                {formatDateDisplay(values.scheduledDate)}
              </p>
            </div>
            <div>
              <p style={{ color: 'rgb(var(--muted-foreground))' }}>Giờ khám</p>
              <p className="font-semibold mt-0.5" style={{ color: 'rgb(var(--primary))' }}>
                {values.scheduledTime}
              </p>
            </div>
            <div className="col-span-2">
              <p style={{ color: 'rgb(var(--muted-foreground))' }}>Triệu chứng lâm sàng</p>
              <p className="font-semibold mt-0.5 italic" style={{ color: 'rgb(var(--foreground))' }}>
                "{values.symptoms}"
              </p>
            </div>
          </div>
        </div>

        <div className="border-t" style={{ borderColor: 'rgb(var(--border))' }} />

        {/* Fee Section */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold" style={{ color: 'rgb(var(--foreground))' }}>
            Phí khám tạm tính
          </span>
          <span className="text-lg font-bold" style={{ color: 'rgb(var(--primary))' }}>
            {values.consultationFee ? formatVND(values.consultationFee) : 'Miễn phí / Chưa có giá'}
          </span>
        </div>
      </div>

      {/* Payment Selection & Actions */}
      <div className="space-y-4 pt-2">
        <label className="form-label block">Chọn phương thức xác nhận & thanh toán *</label>
        
        {/* Method 1: ONLINE */}
        <motion.button
          type="button"
          id="confirm-pay-online"
          disabled={isSubmitting}
          onClick={() => onSubmit('ONLINE')}
          className="w-full flex items-start gap-4 p-4 rounded-xl text-left border transition-all duration-200"
          style={{
            backgroundColor: 'rgb(var(--card))',
            borderColor: 'rgb(var(--accent) / 0.5)',
            boxShadow: 'var(--shadow-sm)',
          }}
          whileTap={{ scale: 0.98 }}
        >
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'rgb(var(--accent) / 0.1)',
              color: 'rgb(var(--accent))',
            }}
          >
            <CreditCard size={20} />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm" style={{ color: 'rgb(var(--foreground))' }}>
                Thanh toán trực tuyến (VietQR)
              </span>
              <span
                className="text-xs font-semibold px-2 py-0.5 rounded-full shrink-0"
                style={{
                  backgroundColor: 'rgb(var(--accent) / 0.1)',
                  color: 'rgb(var(--accent))',
                }}
              >
                Ưu tiên khám
              </span>
            </div>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'rgb(var(--muted-foreground))' }}>
              Xếp thẳng vào <strong>Hàng đợi Ưu tiên (Priority)</strong> khi check-in, giúp giảm tối đa thời gian chờ khám.
            </p>
          </div>
        </motion.button>

        {/* Method 2: AT_CLINIC */}
        <motion.button
          type="button"
          id="confirm-pay-clinic"
          disabled={isSubmitting}
          onClick={() => onSubmit('AT_CLINIC')}
          className="w-full flex items-start gap-4 p-4 rounded-xl text-left border transition-all duration-200"
          style={{
            backgroundColor: 'rgb(var(--card))',
            borderColor: 'rgb(var(--border))',
            boxShadow: 'var(--shadow-sm)',
          }}
          whileTap={{ scale: 0.98 }}
        >
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'rgb(var(--primary) / 0.1)',
              color: 'rgb(var(--primary))',
            }}
          >
            <Clock size={20} />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm" style={{ color: 'rgb(var(--foreground))' }}>
                Thanh toán tại phòng khám
              </span>
              <span
                className="text-xs font-semibold px-2 py-0.5 rounded-full shrink-0"
                style={{
                  backgroundColor: 'rgb(var(--muted))',
                  color: 'rgb(var(--muted-foreground))',
                }}
              >
                Hàng thường
              </span>
            </div>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'rgb(var(--muted-foreground))' }}>
              Xếp vào <strong>Hàng thường</strong>. Đóng tiền mặt hoặc quẹt thẻ tại quầy tiếp tân khi đến khám.
            </p>
          </div>
        </motion.button>
      </div>
      
      {isSubmitting && (
        <div className="flex items-center justify-center gap-2 py-2">
          <div className="w-5 h-5 border-2 rounded-full border-t-transparent animate-spin" style={{ borderColor: 'rgb(var(--primary)) rgb(var(--primary)) transparent' }}></div>
          <span className="text-sm font-medium" style={{ color: 'rgb(var(--muted-foreground))' }}>Đang xử lý đặt lịch...</span>
        </div>
      )}
    </div>
  )
}
