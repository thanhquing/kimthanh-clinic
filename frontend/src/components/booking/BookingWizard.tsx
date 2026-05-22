'use client'

import { useState, useCallback } from 'react'
import { useForm, FormProvider } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion, AnimatePresence } from 'framer-motion'
import { Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCreateBooking } from '@/hooks/use-booking'
import StepPatientInfo from './StepPatientInfo'
import StepSelectService from './StepSelectService'
import StepSelectDateTime from './StepSelectDateTime'
import StepConfirmation from './StepConfirmation'
import BookingSuccess from './BookingSuccess'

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

const STEPS = [
  { label: 'Thông tin', shortLabel: 'Info' },
  { label: 'Dịch vụ', shortLabel: 'Service' },
  { label: 'Lịch khám', shortLabel: 'Date' },
  { label: 'Xác nhận', shortLabel: 'Confirm' },
]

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
  const [bookingResult, setBookingResult] = useState<any>(null)
  const createBooking = useCreateBooking()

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
      setCurrentStep((prev) => Math.min(prev + 1, STEPS.length - 1))
    }
  }, [currentStep, trigger])

  const handleBack = useCallback(() => {
    setDirection(-1)
    setCurrentStep((prev) => Math.max(prev - 1, 0))
  }, [])

  const handleSubmit = useCallback(
    async (paymentMethod: 'ONLINE' | 'AT_CLINIC') => {
      methods.setValue('paymentMethod', paymentMethod)

      // Trigger full validation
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
        existing_patient_id: values.existingPatientId,
        specialization: values.specialization,
        doctor_id: values.doctorId,
        symptoms: values.symptoms,
        scheduled_date: values.scheduledDate,
        scheduled_time: values.scheduledTime,
        payment_method: paymentMethod,
      }

      try {
        const result = await createBooking.mutateAsync(payload)
        setBookingResult(result)
        setDirection(1)
        setCurrentStep(4) // Success step
      } catch {
        // Error handled by mutation onError
      }
    },
    [methods, trigger, getValues, createBooking]
  )

  const handleReset = useCallback(() => {
    methods.reset()
    setBookingResult(null)
    setCurrentStep(0)
    setDirection(-1)
  }, [methods])

  // Success screen
  if (currentStep === 4 && bookingResult) {
    return <BookingSuccess result={bookingResult} onReset={handleReset} />
  }

  return (
    <div className="space-y-6">
      {/* Stepper Progress Bar */}
      <div className="px-2" id="booking-stepper">
        <div className="flex items-center justify-between relative">
          {/* Connecting lines */}
          <div className="absolute top-5 left-0 right-0 flex items-center px-6">
            {STEPS.slice(0, -1).map((_, index) => (
              <div
                key={`line-${index}`}
                className="flex-1 h-[2px] mx-1 rounded-full transition-all duration-300"
                style={{
                  backgroundColor:
                    index < currentStep
                      ? 'rgb(var(--accent))'
                      : 'rgb(var(--border))',
                }}
              />
            ))}
          </div>

          {/* Step circles */}
          {STEPS.map((step, index) => {
            const isCompleted = index < currentStep
            const isActive = index === currentStep
            const isFuture = index > currentStep

            return (
              <div
                key={step.label}
                className="flex flex-col items-center relative z-10"
              >
                <motion.div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold transition-all duration-300"
                  style={{
                    backgroundColor: isCompleted
                      ? 'rgb(var(--accent))'
                      : isActive
                        ? 'rgb(var(--primary))'
                        : 'rgb(var(--card))',
                    color: isCompleted || isActive
                      ? 'white'
                      : 'rgb(var(--muted-foreground))',
                    border: isFuture
                      ? '2px solid rgb(var(--border))'
                      : 'none',
                    boxShadow: isActive ? '0 0 0 4px rgb(var(--primary) / 0.15)' : 'none',
                  }}
                  animate={{
                    scale: isActive ? 1.05 : 1,
                  }}
                  transition={{ duration: 0.2 }}
                >
                  {isCompleted ? (
                    <Check size={18} strokeWidth={3} />
                  ) : (
                    index + 1
                  )}
                </motion.div>
                <span
                  className="text-xs mt-1.5 font-medium whitespace-nowrap"
                  style={{
                    color: isActive
                      ? 'rgb(var(--primary))'
                      : isCompleted
                        ? 'rgb(var(--accent))'
                        : 'rgb(var(--muted-foreground))',
                  }}
                >
                  {step.label}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Step Content */}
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
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </FormProvider>

      {/* Navigation Buttons */}
      {currentStep < 3 && (
        <div className="flex gap-3 pt-2">
          {currentStep > 0 && (
            <Button
              id="booking-back-btn"
              variant="ghost"
              size="lg"
              onClick={handleBack}
              className="flex-1"
              style={{
                borderRadius: 'var(--radius)',
                minHeight: '48px',
              }}
            >
              Quay lại
            </Button>
          )}
          <Button
            id="booking-next-btn"
            variant="primary"
            size="lg"
            onClick={handleNext}
            className="flex-1"
            style={{
              borderRadius: 'var(--radius)',
              minHeight: '48px',
            }}
          >
            Tiếp tục
          </Button>
        </div>
      )}
    </div>
  )
}
