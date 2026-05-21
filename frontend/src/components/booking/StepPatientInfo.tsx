'use client'

import { useFormContext } from 'react-hook-form'
import { Search, UserCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useLookupPatient } from '@/hooks/use-booking'
import type { BookingFormData } from './BookingWizard'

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
      const result = await lookupPatient.mutateAsync(phone)
      if (result?.data) {
        const patient = result.data
        setValue('patientFirstName', patient.first_name || '', { shouldValidate: true })
        setValue('patientLastName', patient.last_name || '', { shouldValidate: true })
        setValue('patientDob', patient.dob || '', { shouldValidate: true })
        setValue('patientGender', patient.gender || 'male', { shouldValidate: true })
        setValue('patientAddress', patient.address || '', { shouldValidate: true })
        setValue('existingPatientId', patient.id)
      }
    } catch {
      // Patient not found - that's OK, user fills manually
    }
  }

  return (
    <div className="space-y-5" id="step-patient-info">
      {/* Section title */}
      <div>
        <h2
          className="text-xl font-semibold"
          style={{ color: 'rgb(var(--foreground))' }}
        >
          Thông tin bệnh nhân
        </h2>
        <p
          className="text-sm mt-1"
          style={{ color: 'rgb(var(--muted-foreground))' }}
        >
          Nhập số điện thoại để tra cứu hồ sơ hoặc điền thông tin mới
        </p>
      </div>

      {/* Existing patient badge */}
      {existingPatientId && (
        <div
          className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium"
          style={{
            backgroundColor: 'rgb(var(--accent) / 0.1)',
            color: 'rgb(var(--accent))',
          }}
          id="existing-patient-badge"
        >
          <UserCheck size={16} />
          Bệnh nhân đã có hồ sơ
        </div>
      )}

      {/* Phone lookup */}
      <div className="space-y-2">
        <label className="form-label">Số điện thoại *</label>
        <div className="flex gap-2">
          <div className="flex-1">
            <Input
              id="patient-phone-input"
              type="tel"
              placeholder="0912 345 678"
              {...register('patientPhone')}
              error={errors.patientPhone?.message}
            />
          </div>
          <Button
            id="patient-lookup-btn"
            type="button"
            variant="outline"
            onClick={handleLookup}
            loading={lookupPatient.isPending}
            icon={<Search size={16} />}
            style={{
              minHeight: '48px',
              borderRadius: 'var(--radius)',
              minWidth: '100px',
            }}
          >
            Tra cứu
          </Button>
        </div>
      </div>

      {/* Name fields */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <label className="form-label">Họ *</label>
          <Input
            id="patient-firstname-input"
            placeholder="Nguyễn"
            {...register('patientFirstName')}
            error={errors.patientFirstName?.message}
          />
        </div>
        <div className="space-y-2">
          <label className="form-label">Tên *</label>
          <Input
            id="patient-lastname-input"
            placeholder="Văn A"
            {...register('patientLastName')}
            error={errors.patientLastName?.message}
          />
        </div>
      </div>

      {/* Date of birth */}
      <div className="space-y-2">
        <label className="form-label">Ngày sinh *</label>
        <input
          id="patient-dob-input"
          type="date"
          className="form-input"
          {...register('patientDob')}
          style={{ minHeight: '48px' }}
        />
        {errors.patientDob && (
          <p className="text-sm text-red-500 animate-fade-in">
            {errors.patientDob.message}
          </p>
        )}
      </div>

      {/* Gender */}
      <div className="space-y-2">
        <label className="form-label">Giới tính *</label>
        <div className="grid grid-cols-3 gap-2" id="patient-gender-select">
          {[
            { value: 'male', label: 'Nam' },
            { value: 'female', label: 'Nữ' },
            { value: 'other', label: 'Khác' },
          ].map((option) => {
            const selected = watch('patientGender') === option.value
            return (
              <button
                key={option.value}
                type="button"
                id={`gender-${option.value}`}
                onClick={() =>
                  setValue('patientGender', option.value as BookingFormData['patientGender'], {
                    shouldValidate: true,
                  })
                }
                className="py-3 px-4 rounded-xl text-sm font-medium transition-all duration-200"
                style={{
                  backgroundColor: selected
                    ? 'rgb(var(--primary))'
                    : 'rgb(var(--input))',
                  color: selected
                    ? 'white'
                    : 'rgb(var(--foreground))',
                  border: selected
                    ? '2px solid rgb(var(--primary))'
                    : '1px solid rgb(var(--border))',
                  minHeight: '48px',
                }}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Address */}
      <div className="space-y-2">
        <label className="form-label">Địa chỉ *</label>
        <textarea
          id="patient-address-input"
          className="form-input resize-none"
          rows={2}
          placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành"
          {...register('patientAddress')}
          style={{ minHeight: '80px' }}
        />
        {errors.patientAddress && (
          <p className="text-sm text-red-500 animate-fade-in">
            {errors.patientAddress.message}
          </p>
        )}
      </div>
    </div>
  )
}
