'use client'

import { useMemo, useRef, useEffect } from 'react'
import { useFormContext } from 'react-hook-form'
import { useAvailableSlots } from '@/hooks/use-booking'
import type { BookingFormData } from './BookingWizard'

const DAYS_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const MONTHS_VI = ['Th1', 'Th2', 'Th3', 'Th4', 'Th5', 'Th6', 'Th7', 'Th8', 'Th9', 'Th10', 'Th11', 'Th12']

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
  return date.getDate() === today.getDate() && date.getMonth() === today.getMonth() && date.getFullYear() === today.getFullYear()
}

function isSunday(date: Date): boolean {
  return date.getDay() === 0
}

export default function StepSelectDateTime() {
  const { setValue, watch, formState: { errors } } = useFormContext<BookingFormData>()

  const selectedDate = watch('scheduledDate')
  const selectedTime = watch('scheduledTime')
  const doctorId = watch('doctorId')
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  const dates = useMemo(() => generateNext14Days(), [])

  const { data: slotsData, isLoading: slotsLoading } = useAvailableSlots(String(doctorId), selectedDate)

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollLeft = 0
    }
  }, [])

  const handleSelectDate = (date: Date) => {
    if (isSunday(date)) return
    setValue('scheduledDate', formatDateParam(date), { shouldValidate: true })
    setValue('scheduledTime', '')
  }

  const handleSelectTime = (time: string) => {
    setValue('scheduledTime', time, { shouldValidate: true })
  }

  const morningSlots: any[] = []
  const afternoonSlots: any[] = []
  const allSlots = slotsData?.slots || []
  allSlots.forEach((slot: any) => {
    const time = slot.time || slot
    const timeStr = typeof time === 'string' ? time : ''
    const hour = parseInt(timeStr.split(':')[0], 10)
    if (hour < 12) morningSlots.push(slot)
    else afternoonSlots.push(slot)
  })

  return (
    <div className="space-y-5" id="step-select-datetime">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Chọn ngày giờ</h2>
        <p className="text-sm text-slate-500 mt-1">Chọn ngày và khung giờ phù hợp với bạn</p>
      </div>

      {/* Horizontal Date Picker */}
      <div>
        <p className="text-sm font-medium text-slate-700 mb-2">Ngày khám *</p>
        <div
          ref={scrollContainerRef}
          className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', WebkitOverflowScrolling: 'touch' } as React.CSSProperties}
        >
          {dates.map((date) => {
            const dateStr = formatDateParam(date)
            const isSelected = selectedDate === dateStr
            const sunday = isSunday(date)
            const today = isToday(date)

            return (
              <button
                key={dateStr}
                type="button"
                id={`date-card-${dateStr}`}
                disabled={sunday}
                onClick={() => handleSelectDate(date)}
                className={`flex flex-col items-center py-3 px-3 rounded-xl shrink-0 border transition-all duration-200 ${
                  isSelected
                    ? 'bg-blue-600 text-white border-blue-600'
                    : sunday
                      ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-50'
                      : today
                        ? 'bg-white text-slate-900 border-blue-300'
                        : 'bg-white text-slate-900 border-slate-300 hover:border-blue-500'
                }`}
                style={{ minWidth: '68px' }}
              >
                <span className="text-xs font-medium">{DAYS_VI[date.getDay()]}</span>
                <span className="text-xl font-bold mt-0.5">{date.getDate()}</span>
                <span className="text-xs mt-0.5">{MONTHS_VI[date.getMonth()]}</span>
                {today && (
                  <div className={`w-1.5 h-1.5 rounded-full mt-1 ${isSelected ? 'bg-white' : 'bg-blue-600'}`} />
                )}
              </button>
            )
          })}
        </div>
        {errors.scheduledDate && <p className="text-sm text-red-500 mt-2">{errors.scheduledDate.message}</p>}
      </div>

      {/* Time Slots */}
      {selectedDate && (
        <div className="space-y-4">
          <p className="text-sm font-medium text-slate-700">Giờ khám *</p>

          {slotsLoading ? (
            <div className="space-y-3">
              <div className="loading-skeleton h-8 w-32 rounded-lg" />
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <div key={i} className="loading-skeleton h-11 rounded-lg" />
                ))}
              </div>
            </div>
          ) : (
            <>
              {morningSlots.length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-2">Buổi sáng</p>
                  <div className="grid grid-cols-4 gap-2">
                    {morningSlots.map((slot: any) => {
                      const time = slot.time || slot
                      const timeStr = typeof time === 'string' ? time : ''
                      const available = slot.available !== false
                      const isSelected = selectedTime === timeStr
                      return (
                        <button
                          key={timeStr}
                          type="button"
                          id={`time-slot-${timeStr}`}
                          disabled={!available}
                          onClick={() => handleSelectTime(timeStr)}
                          className={`px-2 py-2 rounded-lg text-sm font-medium transition-colors ${
                            isSelected
                              ? 'bg-blue-600 text-white'
                              : available
                                ? 'bg-white border border-slate-300 hover:border-blue-500 text-slate-900'
                                : 'bg-slate-100 text-slate-300 line-through cursor-not-allowed'
                          }`}
                        >
                          {timeStr}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {afternoonSlots.length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-2">Buổi chiều</p>
                  <div className="grid grid-cols-4 gap-2">
                    {afternoonSlots.map((slot: any) => {
                      const time = slot.time || slot
                      const timeStr = typeof time === 'string' ? time : ''
                      const available = slot.available !== false
                      const isSelected = selectedTime === timeStr
                      return (
                        <button
                          key={timeStr}
                          type="button"
                          id={`time-slot-${timeStr}`}
                          disabled={!available}
                          onClick={() => handleSelectTime(timeStr)}
                          className={`px-2 py-2 rounded-lg text-sm font-medium transition-colors ${
                            isSelected
                              ? 'bg-blue-600 text-white'
                              : available
                                ? 'bg-white border border-slate-300 hover:border-blue-500 text-slate-900'
                                : 'bg-slate-100 text-slate-300 line-through cursor-not-allowed'
                          }`}
                        >
                          {timeStr}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {morningSlots.length === 0 && afternoonSlots.length === 0 && (
                <div className="text-center py-8 rounded-xl bg-slate-100 text-slate-500">
                  <p className="text-sm">Không có lịch trống cho ngày này</p>
                  <p className="text-xs mt-1">Vui lòng chọn ngày khác</p>
                </div>
              )}
            </>
          )}

          {errors.scheduledTime && <p className="text-sm text-red-500">{errors.scheduledTime.message}</p>}
        </div>
      )}
    </div>
  )
}
