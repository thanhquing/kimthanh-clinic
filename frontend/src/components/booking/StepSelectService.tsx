'use client'

import { useFormContext } from 'react-hook-form'
import {
  Stethoscope, Baby, Heart, Brain, Bone, Eye, Ear,
  Activity, Pill, Syringe, ShieldCheck, Zap,
} from 'lucide-react'
import { useSpecializations, usePublicDoctors } from '@/hooks/use-booking'
import type { BookingFormData } from './BookingWizard'

const SPECIALIZATION_ICONS: Record<string, React.ReactNode> = {
  'Nội khoa': <Stethoscope size={24} />,
  'Nhi khoa': <Baby size={24} />,
  'Tim mạch': <Heart size={24} />,
  'Thần kinh': <Brain size={24} />,
  'Cơ xương khớp': <Bone size={24} />,
  'Mắt': <Eye size={24} />,
  'Tai Mũi Họng': <Ear size={24} />,
  'Sản phụ khoa': <Activity size={24} />,
  'Da liễu': <ShieldCheck size={24} />,
  'Ngoại khoa': <Syringe size={24} />,
  'default': <Pill size={24} />,
}

function getSpecIcon(name: string) {
  return SPECIALIZATION_ICONS[name] || SPECIALIZATION_ICONS['default']
}

function formatVND(amount: number) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount)
}

export default function StepSelectService() {
  const { setValue, watch, formState: { errors }, register } = useFormContext<BookingFormData>()

  const selectedSpec = watch('specialization')
  const selectedDoctorId = watch('doctorId')

  const { data: specializations, isLoading: specLoading } = useSpecializations()
  const { data: doctors, isLoading: doctorsLoading } = usePublicDoctors(selectedSpec)

  const handleSelectSpec = (specName: string) => {
    setValue('specialization', specName, { shouldValidate: true })
    setValue('doctorId', '')
    setValue('doctorName', '')
    setValue('consultationFee', 0)
  }

  const handleSelectDoctor = (doctor: any) => {
    setValue('doctorId', doctor.id, { shouldValidate: true })
    const fullName = doctor.name || `${doctor.first_name} ${doctor.last_name}`
    setValue('doctorName', fullName)
    setValue('consultationFee', doctor.consultation_fee || 0)
  }

  const handleSelectAnyDoctor = () => {
    setValue('doctorId', '-1', { shouldValidate: true })
    setValue('doctorName', 'Bác sĩ bất kỳ (nhanh nhất)')
    setValue('consultationFee', 0)
  }

  return (
    <div className="space-y-5" id="step-select-service">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Chọn dịch vụ & bác sĩ</h2>
        <p className="text-sm text-slate-500 mt-1">Chọn chuyên khoa và bác sĩ bạn muốn khám</p>
      </div>

      {/* Specializations */}
      <div>
        <p className="text-sm font-medium text-slate-700 mb-2">Chuyên khoa *</p>
        {specLoading ? (
          <div className="grid grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((i) => <div key={i} className="loading-skeleton h-24 rounded-xl" />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {(specializations || []).map((spec: any, index: number) => {
              const isSelected = selectedSpec === spec.name
              return (
                <button
                  key={spec.name || index}
                  type="button"
                  id={`spec-card-${index}`}
                  onClick={() => handleSelectSpec(spec.name)}
                  className={`flex flex-col items-center gap-2 p-4 rounded-xl border text-center transition-all duration-200 ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50 text-blue-600'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-blue-400'
                  }`}
                  style={{ minHeight: '96px' }}
                >
                  <span>{getSpecIcon(spec.name)}</span>
                  <span className="text-sm font-medium leading-tight">{spec.name}</span>
                  {spec.doctor_count !== undefined && (
                    <span className="text-xs text-slate-500">{spec.doctor_count} bác sĩ</span>
                  )}
                </button>
              )
            })}
          </div>
        )}
        {errors.specialization && <p className="text-sm text-red-500 mt-2">{errors.specialization.message}</p>}
      </div>

      {/* Doctor List */}
      {selectedSpec && (
        <div>
          <p className="text-sm font-medium text-slate-700 mb-2">Bác sĩ *</p>
          {doctorsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => <div key={i} className="loading-skeleton h-20 rounded-xl" />)}
            </div>
          ) : (
            <div className="space-y-2">
              {/* Any doctor option */}
              <label className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer ${
                selectedDoctorId === '-1' ? 'border-blue-600 bg-blue-50' : 'border-slate-200'
              }`}>
                <input
                  type="radio"
                  name="doc"
                  checked={selectedDoctorId === '-1'}
                  onChange={handleSelectAnyDoctor}
                  className="accent-blue-600"
                  id="doctor-any"
                />
                <div className="avatar w-11 h-11 text-amber-700" style={{ background: '#FEF3C7' }}>
                  <Zap size={18} />
                </div>
                <div className="flex-1">
                  <div className="font-semibold text-sm text-slate-900">Bác sĩ bất kỳ (nhanh nhất)</div>
                  <div className="text-xs text-slate-500">Hệ thống tự chọn bác sĩ có lịch sớm nhất</div>
                </div>
              </label>

              {/* Doctor list */}
              {(doctors || []).map((doctor: any, index: number) => {
                const isSelected = selectedDoctorId === doctor.id
                return (
                  <label key={doctor.id} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer ${
                    isSelected ? 'border-blue-600 bg-blue-50' : 'border-slate-200'
                  }`}>
                    <input
                      type="radio"
                      name="doc"
                      checked={isSelected}
                      onChange={() => handleSelectDoctor(doctor)}
                      className="accent-blue-600"
                      id={`doctor-card-${index}`}
                    />
                    <div className="avatar w-11 h-11 text-sm font-semibold">
                      {(doctor.name || doctor.first_name || 'B').charAt(0)}
                    </div>
                    <div className="flex-1">
                      <div className="font-semibold text-sm text-slate-900">
                        BS. {doctor.name || `${doctor.first_name} ${doctor.last_name}`}
                      </div>
                      <div className="text-xs text-slate-500">{doctor.specialization || selectedSpec}</div>
                    </div>
                    {doctor.consultation_fee > 0 && (
                      <div className="text-sm font-bold text-blue-700">{formatVND(doctor.consultation_fee)}</div>
                    )}
                  </label>
                )
              })}
            </div>
          )}
          {errors.doctorId && <p className="text-sm text-red-500 mt-2">{errors.doctorId.message}</p>}
        </div>
      )}

      {/* Symptoms */}
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Triệu chứng *</span>
        <textarea
          id="symptoms-input"
          rows={3}
          placeholder="Mô tả ngắn triệu chứng hoặc lý do khám"
          className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 placeholder:text-slate-400 transition-[border-color,box-shadow] duration-150 resize-none"
          style={{ minHeight: '80px' }}
          {...register('symptoms')}
        />
        {errors.symptoms && <p className="mt-1 text-sm text-red-500">{errors.symptoms.message}</p>}
      </label>
    </div>
  )
}
