'use client'

import { useFormContext } from 'react-hook-form'
import { Search, UserCheck } from 'lucide-react'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { useLookupPatient } from '@/hooks/use-booking'
import type { BookingFormData } from './BookingWizard'

const inputCls = 'w-full border border-slate-300 rounded-lg px-3 py-3 text-sm bg-white text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 placeholder:text-slate-400 transition-[border-color,box-shadow] duration-150'
const labelCls = 'block text-sm font-medium text-slate-700 mb-1.5'

export default function StepPatientInfo() {
  const {
    register,
    setValue,
    formState: { errors },
    watch,
  } = useFormContext<BookingFormData>()

  const lookupPatient = useLookupPatient()
  const existingPatientId = watch('existingPatientId')
  const phone = watch('patientPhone')

  const handleLookup = async () => {
    if (!phone || phone.length < 10) return
    try {
      const patient = await lookupPatient.mutateAsync(phone)
      if (patient?.found) {
        setValue('patientFirstName', patient.first_name || '', { shouldValidate: true })
        setValue('patientLastName', patient.last_name || '', { shouldValidate: true })
        setValue('patientDob', patient.date_of_birth || '', { shouldValidate: true })
        setValue('patientGender', (patient.gender as 'male' | 'female' | 'other') || 'male', { shouldValidate: true })
        setValue('existingPatientId', patient.patient_id ? String(patient.patient_id) : undefined)
      }
    } catch {
      // Patient not found — user fills manually
    }
  }

  return (
    <div className="space-y-5" id="step-patient-info">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Thông tin bệnh nhân</h2>
        <p className="text-sm text-slate-500 mt-1">Đã từng khám tại đây? Nhập SĐT để tự điền.</p>
      </div>

      {existingPatientId && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium bg-green-50 text-green-700 border border-green-200" id="existing-patient-badge">
          <UserCheck size={16} />
          Bệnh nhân đã có hồ sơ
        </div>
      )}

      {/* Phone lookup */}
      <label className="block">
        <span className={labelCls}>Số điện thoại *</span>
        <div className="flex gap-2">
          <input
            id="patient-phone-input"
            type="tel"
            placeholder="0901 234 567"
            className={`flex-1 ${inputCls} ${errors.patientPhone ? 'border-red-500 focus:border-red-500 focus:ring-red-100' : ''}`}
            {...register('patientPhone')}
          />
          <button
            id="patient-lookup-btn"
            type="button"
            onClick={handleLookup}
            disabled={lookupPatient.isPending}
            className="flex items-center gap-1.5 px-4 py-3 bg-slate-900 hover:bg-slate-700 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {lookupPatient.isPending ? <LoadingSpinner size="sm" /> : <Search size={15} />}
            Tra cứu
          </button>
        </div>
        {errors.patientPhone && <p className="mt-1 text-sm text-red-500">{errors.patientPhone.message}</p>}
      </label>

      {/* Name fields */}
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={labelCls}>Họ *</span>
          <input id="patient-firstname-input" placeholder="Nguyễn" className={`${inputCls} ${errors.patientFirstName ? 'border-red-500' : ''}`} {...register('patientFirstName')} />
          {errors.patientFirstName && <p className="mt-1 text-sm text-red-500">{errors.patientFirstName.message}</p>}
        </label>
        <label className="block">
          <span className={labelCls}>Tên *</span>
          <input id="patient-lastname-input" placeholder="Văn A" className={`${inputCls} ${errors.patientLastName ? 'border-red-500' : ''}`} {...register('patientLastName')} />
          {errors.patientLastName && <p className="mt-1 text-sm text-red-500">{errors.patientLastName.message}</p>}
        </label>
      </div>

      {/* Date of birth */}
      <label className="block">
        <span className={labelCls}>Ngày sinh *</span>
        <input
          id="patient-dob-input"
          type="date"
          className={`${inputCls} ${errors.patientDob ? 'border-red-500' : ''}`}
          {...register('patientDob')}
        />
        {errors.patientDob && <p className="mt-1 text-sm text-red-500">{errors.patientDob.message}</p>}
      </label>

      {/* Gender */}
      <div>
        <span className={labelCls}>Giới tính *</span>
        <div className="grid grid-cols-3 gap-2" id="patient-gender-select">
          {([
            { value: 'male', label: 'Nam' },
            { value: 'female', label: 'Nữ' },
            { value: 'other', label: 'Khác' },
          ] as const).map((opt) => {
            const sel = watch('patientGender') === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                id={`gender-${opt.value}`}
                onClick={() => setValue('patientGender', opt.value, { shouldValidate: true })}
                className={`py-3 px-4 rounded-lg text-sm font-medium border transition-colors duration-150 ${
                  sel
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:border-blue-400'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Address */}
      <label className="block">
        <span className={labelCls}>Địa chỉ *</span>
        <textarea
          id="patient-address-input"
          rows={2}
          placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành"
          className={`${inputCls} resize-none`}
          style={{ minHeight: '80px' }}
          {...register('patientAddress')}
        />
        {errors.patientAddress && <p className="mt-1 text-sm text-red-500">{errors.patientAddress.message}</p>}
      </label>
    </div>
  )
}
