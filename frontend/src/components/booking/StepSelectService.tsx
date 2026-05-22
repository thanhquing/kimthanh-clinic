'use client'

import { useFormContext } from 'react-hook-form'
import { motion } from 'framer-motion'
import {
  Stethoscope,
  Baby,
  Heart,
  Brain,
  Bone,
  Eye,
  Ear,
  Activity,
  Pill,
  Syringe,
  ShieldCheck,
  Check,
  Zap,
} from 'lucide-react'
import { useSpecializations, usePublicDoctors } from '@/hooks/use-booking'
import type { BookingFormData } from './BookingWizard'

// Map specialization names to icons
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
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount)
}

export default function StepSelectService() {
  const {
    setValue,
    watch,
    formState: { errors },
    register,
  } = useFormContext<BookingFormData>()

  const selectedSpec = watch('specialization')
  const selectedDoctorId = watch('doctorId')

  const { data: specializations, isLoading: specLoading } = useSpecializations()
  const { data: doctors, isLoading: doctorsLoading } = usePublicDoctors(selectedSpec)

  const handleSelectSpec = (specName: string) => {
    setValue('specialization', specName, { shouldValidate: true })
    // Reset doctor selection when changing specialization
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
    <div className="space-y-6" id="step-select-service">
      {/* Section title */}
      <div>
        <h2
          className="text-xl font-semibold"
          style={{ color: 'rgb(var(--foreground))' }}
        >
          Chọn dịch vụ khám
        </h2>
        <p
          className="text-sm mt-1"
          style={{ color: 'rgb(var(--muted-foreground))' }}
        >
          Chọn chuyên khoa và bác sĩ bạn muốn khám
        </p>
      </div>

      {/* Specializations Grid */}
      <div>
        <label className="form-label mb-3 block">Chuyên khoa *</label>
        {specLoading ? (
          <div className="grid grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="loading-skeleton h-24 rounded-xl"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {(specializations?.data || specializations || []).map(
              (spec: any, index: number) => {
                const isSelected = selectedSpec === spec.name
                return (
                  <motion.button
                    key={spec.name || index}
                    type="button"
                    id={`spec-card-${index}`}
                    onClick={() => handleSelectSpec(spec.name)}
                    className="flex flex-col items-center gap-2 p-4 rounded-xl transition-all duration-200 text-center"
                    style={{
                      backgroundColor: isSelected
                        ? 'rgb(var(--primary) / 0.05)'
                        : 'rgb(var(--card))',
                      border: isSelected
                        ? '2px solid rgb(var(--primary))'
                        : '1px solid rgb(var(--border))',
                      boxShadow: isSelected ? '0 0 0 3px rgb(var(--primary) / 0.1)' : 'var(--shadow-sm)',
                      minHeight: '96px',
                    }}
                    whileTap={{ scale: 0.97 }}
                  >
                    <span
                      style={{
                        color: isSelected
                          ? 'rgb(var(--primary))'
                          : 'rgb(var(--muted-foreground))',
                      }}
                    >
                      {getSpecIcon(spec.name)}
                    </span>
                    <span
                      className="text-sm font-medium leading-tight"
                      style={{
                        color: isSelected
                          ? 'rgb(var(--primary))'
                          : 'rgb(var(--foreground))',
                      }}
                    >
                      {spec.name}
                    </span>
                    {spec.doctor_count !== undefined && (
                      <span
                        className="text-xs"
                        style={{ color: 'rgb(var(--muted-foreground))' }}
                      >
                        {spec.doctor_count} bác sĩ
                      </span>
                    )}
                  </motion.button>
                )
              }
            )}
          </div>
        )}
        {errors.specialization && (
          <p className="text-sm text-red-500 mt-2 animate-fade-in">
            {errors.specialization.message}
          </p>
        )}
      </div>

      {/* Doctor List */}
      {selectedSpec && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <label className="form-label mb-3 block">Bác sĩ *</label>
          {doctorsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="loading-skeleton h-20 rounded-xl"
                />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {/* Any doctor option */}
              <motion.button
                type="button"
                id="doctor-any"
                onClick={handleSelectAnyDoctor}
                className="w-full flex items-center gap-3 p-4 rounded-xl transition-all duration-200"
                style={{
                  backgroundColor:
                    selectedDoctorId === '-1'
                      ? 'rgb(var(--primary) / 0.05)'
                      : 'rgb(var(--card))',
                  border:
                    selectedDoctorId === '-1'
                      ? '2px solid rgb(var(--primary))'
                      : '1px solid rgb(var(--border))',
                  boxShadow: selectedDoctorId === '-1' ? '0 0 0 3px rgb(var(--primary) / 0.1)' : 'var(--shadow-sm)',
                }}
                whileTap={{ scale: 0.98 }}
              >
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'rgb(var(--health-warning) / 0.1)',
                    color: 'rgb(var(--health-warning))',
                  }}
                >
                  <Zap size={20} />
                </div>
                <div className="flex-1 text-left">
                  <p
                    className="font-medium text-sm"
                    style={{ color: 'rgb(var(--foreground))' }}
                  >
                    Bác sĩ bất kỳ (nhanh nhất)
                  </p>
                  <p
                    className="text-xs mt-0.5"
                    style={{ color: 'rgb(var(--muted-foreground))' }}
                  >
                    Hệ thống tự chọn bác sĩ có lịch sớm nhất
                  </p>
                </div>
                {selectedDoctorId === '-1' && (
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'rgb(var(--primary))',
                    }}
                  >
                    <Check size={14} color="white" strokeWidth={3} />
                  </div>
                )}
              </motion.button>

              {/* Doctor list */}
              {(doctors?.data || doctors || []).map(
                (doctor: any, index: number) => {
                  const isSelected = selectedDoctorId === doctor.id
                  return (
                    <motion.button
                      key={doctor.id}
                      type="button"
                      id={`doctor-card-${index}`}
                      onClick={() => handleSelectDoctor(doctor)}
                      className="w-full flex items-center gap-3 p-4 rounded-xl transition-all duration-200"
                      style={{
                        backgroundColor: isSelected
                          ? 'rgb(var(--primary) / 0.05)'
                          : 'rgb(var(--card))',
                        border: isSelected
                          ? '2px solid rgb(var(--primary))'
                          : '1px solid rgb(var(--border))',
                        boxShadow: isSelected ? '0 0 0 3px rgb(var(--primary) / 0.1)' : 'var(--shadow-sm)',
                      }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <div
                        className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 text-sm font-semibold"
                        style={{
                          backgroundColor: 'rgb(var(--primary) / 0.1)',
                          color: 'rgb(var(--primary))',
                        }}
                      >
                        {(doctor.name || doctor.first_name || 'B').charAt(0)}
                      </div>
                      <div className="flex-1 text-left">
                        <p
                          className="font-medium text-sm"
                          style={{ color: 'rgb(var(--foreground))' }}
                        >
                          BS. {doctor.name || `${doctor.first_name} ${doctor.last_name}`}
                        </p>
                        <p
                          className="text-xs mt-0.5"
                          style={{ color: 'rgb(var(--muted-foreground))' }}
                        >
                          {doctor.specialization || selectedSpec}
                        </p>
                        {doctor.consultation_fee > 0 && (
                          <p
                            className="text-xs mt-0.5 font-medium"
                            style={{ color: 'rgb(var(--primary))' }}
                          >
                            {formatVND(doctor.consultation_fee)}
                          </p>
                        )}
                      </div>
                      {isSelected && (
                        <div
                          className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: 'rgb(var(--primary))',
                          }}
                        >
                          <Check size={14} color="white" strokeWidth={3} />
                        </div>
                      )}
                    </motion.button>
                  )
                }
              )}
            </div>
          )}
          {errors.doctorId && (
            <p className="text-sm text-red-500 mt-2 animate-fade-in">
              {errors.doctorId.message}
            </p>
          )}
        </motion.div>
      )}

      {/* Symptoms */}
      <div className="space-y-2">
        <label className="form-label">Triệu chứng *</label>
        <textarea
          id="symptoms-input"
          className="form-input resize-none"
          rows={3}
          placeholder="Mô tả ngắn triệu chứng hoặc lý do khám"
          {...register('symptoms')}
          style={{ minHeight: '96px' }}
        />
        {errors.symptoms && (
          <p className="text-sm text-red-500 animate-fade-in">
            {errors.symptoms.message}
          </p>
        )}
      </div>
    </div>
  )
}
