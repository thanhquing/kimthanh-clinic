'use client'

import { useState, useCallback } from 'react'
import { useForm, FormProvider } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { KimThanhLogo } from '@/components/ui/kimthanh-logo'
import { useCreateBooking } from '@/hooks/use-booking'
import { useTurnstile } from '@/hooks/use-turnstile'
import StepPatientInfo from './StepPatientInfo'
import StepSelectService from './StepSelectService'
import StepSelectDateTime from './StepSelectDateTime'
import StepConfirmation from './StepConfirmation'

export const bookingSchema = z.object({
  // Step 1: Patient Info
  patientPhone: z.string().min(10, 'Số điện thoại không hợp lệ'),
  patientFirstName: z.string().min(1, 'Vui lòng nhập họ'),
  patientLastName: z.string().min(1, 'Vui lòng nhập tên'),
  patientDob: z.string().min(1, 'Vui lòng chọn ngày sinh'),
  patientGender: z.enum(['male', 'female', 'other']),
  patientAddress: z.string().min(1, 'Vui lòng nhập địa chỉ'),
  existingPatientId: z.string().optional(),
  // Step 2: Service
  specialization: z.string().min(1, 'Vui lòng chọn chuyên khoa'),
  doctorId: z.string().min(1, 'Vui lòng chọn bác sĩ'),
  doctorName: z.string().optional(),
  consultationFee: z.number().optional(),
  symptoms: z.string().min(1, 'Vui lòng mô tả triệu chứng'),
  // Step 3: DateTime
  scheduledDate: z.string().min(1, 'Vui lòng chọn ngày khám'),
  scheduledTime: z.string().min(1, 'Vui lòng chọn giờ khám'),
  // Step 4: Payment
  paymentMethod: z.enum(['ONLINE', 'AT_CLINIC']),
})

export type BookingFormData = z.infer<typeof bookingSchema>

const TOTAL_STEPS = 4

// Fields to validate at each step
const STEP_FIELDS: Record<number, (keyof BookingFormData)[]> = {
  0: ['patientPhone', 'patientFirstName', 'patientLastName', 'patientDob', 'patientGender', 'patientAddress'],
  1: ['specialization', 'doctorId', 'symptoms'],
  2: ['scheduledDate', 'scheduledTime'],
  3: ['paymentMethod'],
}

const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 300 : -300,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction > 0 ? -300 : 300,
    opacity: 0,
  }),
}

export default function BookingWizard() {
  const [currentStep, setCurrentStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const { token: turnstileToken, widgetProps: turnstileProps, reset: resetTurnstile } = useTurnstile()
  const createBooking = useCreateBooking()
  const router = useRouter()

  const methods = useForm<BookingFormData>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      patientPhone: '',
      patientFirstName: '',
      patientLastName: '',
      patientDob: '',
      patientGender: 'male',
      patientAddress: '',
      existingPatientId: undefined,
      specialization: '',
      doctorId: '',
      doctorName: '',
      consultationFee: 0,
      symptoms: '',
      scheduledDate: '',
      scheduledTime: '',
      paymentMethod: 'AT_CLINIC',
    },
    mode: 'onBlur',
  })

  const { trigger, getValues } = methods

  const handleNext = useCallback(async () => {
    const fields = STEP_FIELDS[currentStep]
    const isValid = await trigger(fields)
    if (isValid) {
      setDirection(1)
      setCurrentStep((prev) => Math.min(prev + 1, TOTAL_STEPS - 1))
    }
  }, [currentStep, trigger])

  const handleBack = useCallback(() => {
    setDirection(-1)
    setCurrentStep((prev) => Math.max(prev - 1, 0))
  }, [])

  const handleSubmit = useCallback(
    async (paymentMethod: 'ONLINE' | 'AT_CLINIC') => {
      methods.setValue('paymentMethod', paymentMethod)

      const isValid = await trigger()
      if (!isValid) return

      const values = getValues()
      const payload = {
        patient_phone: values.patientPhone,
        patient_first_name: values.patientFirstName,
        patient_last_name: values.patientLastName,
        patient_dob: values.patientDob,
        patient_gender: values.patientGender,
        patient_address: values.patientAddress,
        existing_patient_id: values.existingPatientId ? Number(values.existingPatientId) : undefined,
        specialization: values.specialization,
        doctor_id: Number(values.doctorId),
        symptoms: values.symptoms,
        scheduled_date: values.scheduledDate,
        scheduled_time: values.scheduledTime,
        payment_method: paymentMethod,
      }

      try {
        const result = await createBooking.mutateAsync({ data: payload, turnstileToken: turnstileToken ?? undefined })
        sessionStorage.setItem('bookingResult', JSON.stringify(result))
        const isPriority = result.queue_type === 'PRIORITY'
        router.push(`/booking/success?code=${result.booking_id}&priority=${isPriority ? '1' : '0'}`)
      } catch {
        resetTurnstile()
      }
    },
    [methods, trigger, getValues, createBooking, router, turnstileToken, resetTurnstile]
  )

  return (
    <div className="flex flex-col min-h-screen">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="px-5 h-14 flex items-center justify-between">
          <KimThanhLogo id="booking-home-link" />
          <span className="text-xs text-slate-500">
            Bước {currentStep + 1}/{TOTAL_STEPS}
          </span>
        </div>
        {/* Progress bar */}
        <div className="h-1 bg-slate-100">
          <div
            className="h-1 bg-blue-600 transition-all duration-300"
            style={{ width: `${((currentStep + 1) / TOTAL_STEPS) * 100}%` }}
          />
        </div>
      </header>

      {/* Scrollable Step Content */}
      <div className="flex-1 px-5 py-6">
        <FormProvider {...methods}>
          <div className="relative overflow-hidden min-h-[400px]">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={currentStep}
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{
                  x: { type: 'spring', stiffness: 300, damping: 30 },
                  opacity: { duration: 0.2 },
                }}
              >
                {currentStep === 0 && <StepPatientInfo />}
                {currentStep === 1 && <StepSelectService />}
                {currentStep === 2 && <StepSelectDateTime />}
                {currentStep === 3 && (
                  <StepConfirmation
                    onSubmit={handleSubmit}
                    isSubmitting={createBooking.isPending}
                    turnstileToken={turnstileToken}
                    turnstileWidgetProps={turnstileProps}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </FormProvider>
      </div>

      {/* Sticky Footer Nav — hidden on confirmation step (has its own submit buttons) */}
      {currentStep < 3 && (
        <div className="sticky bottom-0 bg-white border-t border-slate-200 p-4 flex gap-2">
          {currentStep > 0 && (
            <button
              id="booking-back-btn"
              type="button"
              onClick={handleBack}
              className="px-4 py-3 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              ← Quay lại
            </button>
          )}
          <button
            id="booking-next-btn"
            type="button"
            onClick={handleNext}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-semibold transition-colors"
          >
            Tiếp tục →
          </button>
        </div>
      )}
    </div>
  )
}
