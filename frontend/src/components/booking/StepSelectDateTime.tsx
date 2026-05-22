'use client'

import { useMemo, useRef, useEffect } from 'react'
import { useFormContext } from 'react-hook-form'
import { motion } from 'framer-motion'
import { Sun, Sunset } from 'lucide-react'
import { useAvailableSlots } from '@/hooks/use-booking'
import type { BookingFormData } from './BookingWizard'

const DAYS_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const MONTHS_VI = [
  'Th1', 'Th2', 'Th3', 'Th4', 'Th5', 'Th6',
  'Th7', 'Th8', 'Th9', 'Th10', 'Th11', 'Th12',
]

function generateNext14Days(): Date[] {
  const days: Date[] = []
  const today = new Date()
  for (let i = 0; i < 14; i++) {
    const d = new Date(today)
    d.setDate(today.getDate() + i)
    days.push(d)
  }
  return days
}

function formatDateParam(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function isToday(date: Date): boolean {
  const today = new Date()
  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  )
}

function isSunday(date: Date): boolean {
  return date.getDay() === 0
}

export default function StepSelectDateTime() {
  const {
    setValue,
    watch,
    formState: { errors },
  } = useFormContext<BookingFormData>()

  const selectedDate = watch('scheduledDate')
  const selectedTime = watch('scheduledTime')
  const doctorId = watch('doctorId')
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  const dates = useMemo(() => generateNext14Days(), [])

  const { data: slotsData, isLoading: slotsLoading } = useAvailableSlots(
    String(doctorId),
    selectedDate
  )

  // Scroll to today on mount
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollLeft = 0
    }
  }, [])

  const handleSelectDate = (date: Date) => {
    if (isSunday(date)) return
    const dateStr = formatDateParam(date)
    setValue('scheduledDate', dateStr, { shouldValidate: true })
    // Reset time when date changes
    setValue('scheduledTime', '')
  }

  const handleSelectTime = (time: string) => {
    setValue('scheduledTime', time, { shouldValidate: true })
  }

  // Parse slots into morning / afternoon groups
  const morningSlots: any[] = []
  const afternoonSlots: any[] = []

  const allSlots = slotsData?.data || slotsData || []
  allSlots.forEach((slot: any) => {
    const time = slot.time || slot
    const timeStr = typeof time === 'string' ? time : ''
    const hour = parseInt(timeStr.split(':')[0], 10)
    if (hour < 12) {
      morningSlots.push(slot)
    } else {
      afternoonSlots.push(slot)
    }
  })

  return (
    <div className="space-y-6" id="step-select-datetime">
      {/* Section title */}
      <div>
        <h2
          className="text-xl font-semibold"
          style={{ color: 'rgb(var(--foreground))' }}
        >
          Chọn ngày & giờ khám
        </h2>
        <p
          className="text-sm mt-1"
          style={{ color: 'rgb(var(--muted-foreground))' }}
        >
          Chọn ngày và khung giờ phù hợp với bạn
        </p>
      </div>

      {/* Horizontal Date Picker */}
      <div>
        <label className="form-label mb-3 block">Ngày khám *</label>
        <div
          ref={scrollContainerRef}
          className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1"
          style={{
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {dates.map((date) => {
            const dateStr = formatDateParam(date)
            const isSelected = selectedDate === dateStr
            const sunday = isSunday(date)
            const today = isToday(date)

            return (
              <motion.button
                key={dateStr}
                type="button"
                id={`date-card-${dateStr}`}
                disabled={sunday}
                onClick={() => handleSelectDate(date)}
                className="flex flex-col items-center py-3 px-3 rounded-xl shrink-0 transition-all duration-200"
                style={{
                  minWidth: '68px',
                  backgroundColor: isSelected
                    ? 'rgb(var(--primary))'
                    : sunday
                      ? 'rgb(var(--muted))'
                      : 'rgb(var(--card))',
                  color: isSelected
                    ? 'white'
                    : sunday
                      ? 'rgb(var(--muted-foreground))'
                      : 'rgb(var(--foreground))',
                  border: isSelected
                    ? '2px solid rgb(var(--primary))'
                    : today
                      ? '2px solid rgb(var(--primary) / 0.3)'
                      : '1px solid rgb(var(--border))',
                  opacity: sunday ? 0.5 : 1,
                  cursor: sunday ? 'not-allowed' : 'pointer',
                }}
                whileTap={sunday ? {} : { scale: 0.95 }}
              >
                <span className="text-xs font-medium">
                  {DAYS_VI[date.getDay()]}
                </span>
                <span className="text-xl font-bold mt-0.5">
                  {date.getDate()}
                </span>
                <span className="text-xs mt-0.5">
                  {MONTHS_VI[date.getMonth()]}
                </span>
                {today && (
                  <div
                    className="w-1.5 h-1.5 rounded-full mt-1"
                    style={{
                      backgroundColor: isSelected
                        ? 'white'
                        : 'rgb(var(--primary))',
                    }}
                  />
                )}
              </motion.button>
            )
          })}
        </div>
        {/* Hide scrollbar */}
        <style jsx>{`
          div::-webkit-scrollbar {
            display: none;
          }
        `}</style>
        {errors.scheduledDate && (
          <p className="text-sm text-red-500 mt-2 animate-fade-in">
            {errors.scheduledDate.message}
          </p>
        )}
      </div>

      {/* Time Slots */}
      {selectedDate && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="space-y-5"
        >
          <label className="form-label">Giờ khám *</label>

          {slotsLoading ? (
            <div className="space-y-4">
              <div className="loading-skeleton h-8 w-32 rounded-lg" />
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div
                    key={i}
                    className="loading-skeleton h-11 w-20 rounded-xl"
                  />
                ))}
              </div>
            </div>
          ) : (
            <>
              {/* Morning slots */}
              {morningSlots.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Sun
                      size={16}
                      style={{ color: 'rgb(var(--health-warning))' }}
                    />
                    <span
                      className="text-sm font-medium"
                      style={{ color: 'rgb(var(--foreground))' }}
                    >
                      Buổi sáng
                    </span>
                    <span
                      className="text-xs"
                      style={{ color: 'rgb(var(--muted-foreground))' }}
                    >
                      07:00 - 11:30
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {morningSlots.map((slot: any) => {
                      const time = slot.time || slot
                      const timeStr = typeof time === 'string' ? time : ''
                      const available = slot.available !== false
                      const isSelected = selectedTime === timeStr

                      return (
                        <motion.button
                          key={timeStr}
                          type="button"
                          id={`time-slot-${timeStr}`}
                          disabled={!available}
                          onClick={() => handleSelectTime(timeStr)}
                          className="py-2.5 px-4 rounded-xl text-sm font-medium transition-all duration-200"
                          style={{
                            backgroundColor: isSelected
                              ? 'rgb(var(--primary))'
                              : available
                                ? 'rgb(var(--card))'
                                : 'rgb(var(--muted))',
                            color: isSelected
                              ? 'white'
                              : available
                                ? 'rgb(var(--foreground))'
                                : 'rgb(var(--muted-foreground))',
                            border: isSelected
                              ? '2px solid rgb(var(--primary))'
                              : available
                                ? '1px solid rgb(var(--primary) / 0.3)'
                                : '1px solid rgb(var(--border))',
                            textDecoration: !available
                              ? 'line-through'
                              : 'none',
                            opacity: !available ? 0.5 : 1,
                            cursor: !available ? 'not-allowed' : 'pointer',
                            minHeight: '44px',
                          }}
                          whileTap={available ? { scale: 0.95 } : {}}
                        >
                          {timeStr}
                        </motion.button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Afternoon slots */}
              {afternoonSlots.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Sunset
                      size={16}
                      style={{ color: 'rgb(var(--health-warning))' }}
                    />
                    <span
                      className="text-sm font-medium"
                      style={{ color: 'rgb(var(--foreground))' }}
                    >
                      Buổi chiều
                    </span>
                    <span
                      className="text-xs"
                      style={{ color: 'rgb(var(--muted-foreground))' }}
                    >
                      13:30 - 17:00
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {afternoonSlots.map((slot: any) => {
                      const time = slot.time || slot
                      const timeStr = typeof time === 'string' ? time : ''
                      const available = slot.available !== false
                      const isSelected = selectedTime === timeStr

                      return (
                        <motion.button
                          key={timeStr}
                          type="button"
                          id={`time-slot-${timeStr}`}
                          disabled={!available}
                          onClick={() => handleSelectTime(timeStr)}
                          className="py-2.5 px-4 rounded-xl text-sm font-medium transition-all duration-200"
                          style={{
                            backgroundColor: isSelected
                              ? 'rgb(var(--primary))'
                              : available
                                ? 'rgb(var(--card))'
                                : 'rgb(var(--muted))',
                            color: isSelected
                              ? 'white'
                              : available
                                ? 'rgb(var(--foreground))'
                                : 'rgb(var(--muted-foreground))',
                            border: isSelected
                              ? '2px solid rgb(var(--primary))'
                              : available
                                ? '1px solid rgb(var(--primary) / 0.3)'
                                : '1px solid rgb(var(--border))',
                            textDecoration: !available
                              ? 'line-through'
                              : 'none',
                            opacity: !available ? 0.5 : 1,
                            cursor: !available ? 'not-allowed' : 'pointer',
                            minHeight: '44px',
                          }}
                          whileTap={available ? { scale: 0.95 } : {}}
                        >
                          {timeStr}
                        </motion.button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* No slots message */}
              {morningSlots.length === 0 && afternoonSlots.length === 0 && (
                <div
                  className="text-center py-8 rounded-xl"
                  style={{
                    backgroundColor: 'rgb(var(--muted))',
                    color: 'rgb(var(--muted-foreground))',
                  }}
                >
                  <p className="text-sm">Không có lịch trống cho ngày này</p>
                  <p className="text-xs mt-1">Vui lòng chọn ngày khác</p>
                </div>
              )}
            </>
          )}

          {errors.scheduledTime && (
            <p className="text-sm text-red-500 animate-fade-in">
              {errors.scheduledTime.message}
            </p>
          )}
        </motion.div>
      )}
    </div>
  )
}
