'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { ArrowLeft, ChevronLeft, ChevronRight, Mail, Monitor, Phone, Plus, Trash2 } from 'lucide-react'
import * as Tabs from '@radix-ui/react-tabs'

import { Modal } from '@/components/ui/modal'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { doctorsAPI, type DoctorShift, type DoctorShiftCreate } from '@/lib/api'
import { qk } from '@/lib/query-keys'
import { ROUTES } from '@/lib/constants'
import { getApiErrorMessage } from '@/lib/api-error'
import { cn } from '@/lib/utils'
import type { Doctor } from '@/types/api'

const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const HOUR_ROWS = ['07:00', '08:00', '09:00', '10:00', '11:00', '13:30', '14:30', '15:30']

function fmtVND(n: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(n)) + ' ₫'
}

function fmtVNDShort(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'tr ₫'
  if (n >= 1_000) return (n / 1_000).toFixed(0) + 'k ₫'
  return fmtVND(n)
}

function initialsFor(d: Doctor): string {
  const a = (d.last_name || '').trim().charAt(0)
  const b = (d.first_name || '').trim().charAt(0)
  return (a + b).toUpperCase() || '?'
}

/** Monday of the week containing ``d`` (local time). */
function startOfWeek(d: Date): Date {
  const out = new Date(d)
  const day = out.getDay()                  // 0=Sun .. 6=Sat
  const diff = day === 0 ? -6 : 1 - day     // shift to Monday
  out.setDate(out.getDate() + diff)
  out.setHours(0, 0, 0, 0)
  return out
}

function addDays(d: Date, n: number): Date {
  const out = new Date(d)
  out.setDate(out.getDate() + n)
  return out
}

function ymKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export default function DoctorDetailPage() {
  const params = useParams<{ id: string }>()
  const doctorId = params?.id

  const [weekStart, setWeekStart] = useState<Date>(() => startOfWeek(new Date()))
  const [statsMonth, setStatsMonth] = useState<string>(() => ymKey(new Date()))
  const [shiftModalOpen, setShiftModalOpen] = useState(false)

  // ── Queries ───────────────────────────────────────────────────────────────
  const doctorQ = useQuery({
    queryKey: doctorId ? qk.doctors.detail(doctorId) : ['__disabled__'],
    queryFn: () => doctorsAPI.getById(doctorId!),
    enabled: !!doctorId,
  })

  const shiftsQ = useQuery({
    queryKey: doctorId ? qk.doctors.shifts(doctorId) : ['__disabled__'],
    queryFn: () => doctorsAPI.listShifts(doctorId!),
    enabled: !!doctorId,
  })

  const weekParams = useMemo(() => ({
    start_date: weekStart.toISOString(),
    end_date: addDays(weekStart, 7).toISOString(),
  }), [weekStart])

  const apptsQ = useQuery({
    queryKey: doctorId ? qk.doctors.appointments(doctorId, weekParams) : ['__disabled__'],
    queryFn: () => doctorsAPI.getAppointments(doctorId!, weekParams),
    enabled: !!doctorId,
  })

  const statsQ = useQuery({
    queryKey: doctorId ? qk.doctors.stats(doctorId, statsMonth) : ['__disabled__'],
    queryFn: () => doctorsAPI.getStats(doctorId!, statsMonth),
    enabled: !!doctorId,
  })

  if (doctorQ.isLoading) {
    return (
      <main className="p-6 flex items-center justify-center min-h-[40vh]">
        <LoadingSpinner />
      </main>
    )
  }
  if (doctorQ.isError || !doctorQ.data) {
    return (
      <main className="p-6 max-w-3xl mx-auto">
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-6 rounded-2xl">
          <h2 className="font-bold mb-1">Không tìm thấy bác sĩ</h2>
          <p className="text-sm">{getApiErrorMessage(doctorQ.error, 'Lỗi tải hồ sơ.')}</p>
          <Link href={ROUTES.DOCTORS} className="text-blue-600 text-sm font-semibold mt-3 inline-block">
            ← Quay lại danh sách
          </Link>
        </div>
      </main>
    )
  }

  const doctor = doctorQ.data
  const fullName = `BS. ${doctor.last_name} ${doctor.first_name}`.trim()

  return (
    <main className="p-6 space-y-5 max-w-[1200px] mx-auto">
      <Link
        href={ROUTES.DOCTORS}
        className="text-sm text-slate-500 hover:text-slate-900 flex items-center gap-1 w-fit"
      >
        <ArrowLeft className="w-4 h-4" />
        Bác sĩ
      </Link>

      {/* ── Profile header ─────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex items-start gap-5 flex-wrap">
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center text-2xl font-bold flex-shrink-0">
          {initialsFor(doctor)}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-2xl font-bold truncate">{fullName}</h2>
          <p className="text-slate-500 text-sm">
            {doctor.specialization}
            {doctor.qualification && ` · ${doctor.qualification}`}
            {doctor.license_number && ` · ${doctor.license_number}`}
          </p>
          <div className="mt-3 flex gap-2 flex-wrap text-sm">
            {doctor.phone && (
              <a
                href={`tel:${doctor.phone}`}
                className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full flex items-center gap-1 hover:bg-blue-100"
              >
                <Phone className="w-3 h-3" /> {doctor.phone}
              </a>
            )}
            <span className="px-3 py-1 bg-slate-100 rounded-full">
              Phí: {fmtVND(doctor.consultation_fee ?? 0)}
            </span>
            <span
              className={cn(
                'inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold',
                doctor.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700',
              )}
            >
              {doctor.is_active ? 'Active' : 'Inactive'}
            </span>
          </div>
        </div>
        <button
          onClick={() => window.open(`/display/${doctor.id}`, '_blank')}
          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-semibold flex items-center gap-2"
        >
          <Monitor className="w-4 h-4" />
          Mở TV display
        </button>
      </div>

      {/* ── Tabs ───────────────────────────────────────────────────────────── */}
      <Tabs.Root defaultValue="schedule" className="bg-white rounded-2xl border border-slate-200">
        <Tabs.List className="flex gap-1 px-3 pt-3 border-b border-slate-200 overflow-x-auto">
          <TabTrigger value="info">Thông tin</TabTrigger>
          <TabTrigger value="schedule">Lịch làm việc</TabTrigger>
          <TabTrigger value="records">Hồ sơ khám</TabTrigger>
          <TabTrigger value="stats">Thống kê</TabTrigger>
        </Tabs.List>

        <div className="p-5">
          {/* Thông tin */}
          <Tabs.Content value="info">
            <div className="grid md:grid-cols-2 gap-3 text-sm">
              <InfoCell label="Bằng cấp" value={doctor.qualification} />
              <InfoCell
                label="Email"
                value={
                  doctor.email ? (
                    <a href={`mailto:${doctor.email}`} className="text-blue-600 hover:underline flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5" /> {doctor.email}
                    </a>
                  ) : '—'
                }
              />
              <InfoCell label="Mã giấy phép" value={doctor.license_number} mono />
              <InfoCell label="Phí khám" value={fmtVND(doctor.consultation_fee ?? 0)} />
              <InfoCell label="SĐT" value={doctor.phone} />
              <InfoCell
                label="Trạng thái"
                value={doctor.is_active ? 'Đang hoạt động' : 'Đã vô hiệu hoá'}
              />
              <div className="md:col-span-2">
                <div className="text-xs text-slate-500">Địa chỉ</div>
                <div className="font-semibold">{doctor.address || '—'}</div>
              </div>
            </div>
          </Tabs.Content>

          {/* Lịch làm việc */}
          <Tabs.Content value="schedule">
            <ScheduleTab
              doctorId={String(doctor.id)}
              weekStart={weekStart}
              setWeekStart={setWeekStart}
              shifts={shiftsQ.data ?? []}
              appointments={apptsQ.data ?? []}
              isLoading={shiftsQ.isLoading || apptsQ.isLoading}
              onOpenAddShift={() => setShiftModalOpen(true)}
            />
          </Tabs.Content>

          {/* Hồ sơ khám */}
          <Tabs.Content value="records">
            <RecordsTab appointments={apptsQ.data ?? []} isLoading={apptsQ.isLoading} />
          </Tabs.Content>

          {/* Thống kê */}
          <Tabs.Content value="stats">
            <StatsTab
              month={statsMonth}
              setMonth={setStatsMonth}
              stats={statsQ.data}
              isLoading={statsQ.isLoading}
            />
          </Tabs.Content>
        </div>
      </Tabs.Root>

      <AddShiftModal
        open={shiftModalOpen}
        onClose={() => setShiftModalOpen(false)}
        doctorId={String(doctor.id)}
      />
    </main>
  )
}

// ── Subcomponents ─────────────────────────────────────────────────────────────

function TabTrigger({ value, children }: { value: string; children: React.ReactNode }) {
  return (
    <Tabs.Trigger
      value={value}
      className="px-4 py-2.5 text-sm font-medium whitespace-nowrap text-slate-600 hover:text-slate-900 border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:text-blue-600"
    >
      {children}
    </Tabs.Trigger>
  )
}

function InfoCell({
  label,
  value,
  mono,
}: {
  label: string
  value?: React.ReactNode
  mono?: boolean
}) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className={cn('font-semibold', mono && 'font-mono')}>{value || '—'}</div>
    </div>
  )
}

interface ScheduleTabProps {
  doctorId: string
  weekStart: Date
  setWeekStart: (d: Date) => void
  shifts: DoctorShift[]
  appointments: import('@/types/api').Appointment[]
  isLoading: boolean
  onOpenAddShift: () => void
}

function ScheduleTab({
  doctorId,
  weekStart,
  setWeekStart,
  shifts,
  appointments,
  isLoading,
  onOpenAddShift,
}: ScheduleTabProps) {
  const qc = useQueryClient()
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])

  const deleteShift = useMutation({
    mutationFn: (shiftId: number) => doctorsAPI.deleteShift(doctorId, shiftId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.doctors.shifts(doctorId) })
      toast.success('Đã xoá ca trực.')
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Xoá thất bại.')),
  })

  // Map: weekday → "HH:MM" → matched shifts for that hour slot.
  const shiftMap = useMemo(() => {
    const m: Record<number, Record<string, DoctorShift[]>> = {}
    for (const s of shifts) {
      m[s.weekday] = m[s.weekday] ?? {}
      // Place the shift under the hour row that falls inside [start, end).
      for (const hr of HOUR_ROWS) {
        if (hr >= s.start_time && hr < s.end_time) {
          ;(m[s.weekday][hr] = m[s.weekday][hr] ?? []).push(s)
        }
      }
    }
    return m
  }, [shifts])

  // Map: weekday-key → "HH" → first appointment to surface a label.
  const apptMap = useMemo(() => {
    const m: Record<string, Record<string, import('@/types/api').Appointment>> = {}
    for (const a of appointments) {
      const d = new Date(a.scheduled_datetime)
      const dayKey = d.toDateString()
      const hr = `${String(d.getHours()).padStart(2, '0')}:00`
      m[dayKey] = m[dayKey] ?? {}
      // Keep earliest appointment per hour slot.
      if (!m[dayKey][hr]) m[dayKey][hr] = a
    }
    return m
  }, [appointments])

  const weekLabel = `Tuần ${format(weekStart, 'dd/MM')} — ${format(addDays(weekStart, 6), 'dd/MM/yyyy')}`

  if (isLoading) return <div className="text-sm text-slate-500">Đang tải lịch…</div>

  return (
    <div>
      <div className="flex justify-between items-center mb-4 gap-3 flex-wrap">
        <div className="flex gap-2 items-center">
          <button
            onClick={() => setWeekStart(addDays(weekStart, -7))}
            className="px-3 py-1.5 text-sm bg-slate-100 hover:bg-slate-200 rounded-lg"
            aria-label="Tuần trước"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="px-3 py-1.5 text-sm font-semibold">{weekLabel}</div>
          <button
            onClick={() => setWeekStart(addDays(weekStart, 7))}
            className="px-3 py-1.5 text-sm bg-slate-100 hover:bg-slate-200 rounded-lg"
            aria-label="Tuần sau"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => setWeekStart(startOfWeek(new Date()))}
            className="ml-2 px-3 py-1.5 text-xs text-slate-500 hover:text-slate-900"
          >
            Tuần này
          </button>
        </div>
        <button
          onClick={onOpenAddShift}
          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold flex items-center gap-1"
        >
          <Plus className="w-4 h-4" />
          Đăng ký ca trực
        </button>
      </div>

      <div className="overflow-x-auto">
        <div className="grid grid-cols-8 text-xs border border-slate-200 rounded-xl overflow-hidden min-w-[700px]">
          <div className="bg-slate-50 p-2"></div>
          {WEEKDAY_LABELS.map((d, i) => (
            <div key={d} className="bg-slate-50 p-2 text-center font-semibold border-l border-slate-200">
              {d}
              <div className="text-slate-500 font-normal">{format(days[i], 'dd/MM')}</div>
            </div>
          ))}

          {HOUR_ROWS.map((hr) => (
            <FragmentRow
              key={hr}
              hour={hr}
              days={days}
              shiftMap={shiftMap}
              apptMap={apptMap}
              onDeleteShift={(id) => {
                if (confirm('Xoá ca trực này?')) deleteShift.mutate(id)
              }}
            />
          ))}
        </div>
      </div>

      {shifts.length === 0 && (
        <div className="mt-4 text-sm text-slate-500 text-center">
          Chưa có ca trực nào — bấm "Đăng ký ca trực" để bắt đầu.
        </div>
      )}
    </div>
  )
}

function FragmentRow({
  hour,
  days,
  shiftMap,
  apptMap,
  onDeleteShift,
}: {
  hour: string
  days: Date[]
  shiftMap: Record<number, Record<string, DoctorShift[]>>
  apptMap: Record<string, Record<string, import('@/types/api').Appointment>>
  onDeleteShift: (shiftId: number) => void
}) {
  return (
    <>
      <div className="border-t border-slate-200 p-2 text-right pr-3 text-slate-500 font-mono">{hour}</div>
      {days.map((day, idx) => {
        const isSunday = idx === 6
        const weekday = idx                              // 0=Mon..6=Sun matches our schema
        const matchedShifts = shiftMap[weekday]?.[hour] ?? []
        const hasShift = matchedShifts.length > 0
        const matchedAppt = apptMap[day.toDateString()]?.[hour]
        return (
          <div
            key={`${day.toDateString()}-${hour}`}
            className={cn(
              'border-t border-l border-slate-200 p-1 h-12 relative group',
              hasShift && 'bg-blue-100/60',
              isSunday && !hasShift && 'bg-slate-50',
            )}
          >
            {matchedAppt && (
              <div
                title={matchedAppt.reason || ''}
                className="text-[10px] bg-blue-600 text-white rounded px-1 py-0.5 truncate"
              >
                {matchedAppt.queue_number ?? '#' + matchedAppt.id}
              </div>
            )}
            {hasShift && !matchedAppt && (
              <button
                onClick={() => onDeleteShift(matchedShifts[0].id)}
                className="absolute top-0.5 right-0.5 opacity-0 group-hover:opacity-100 text-rose-500 hover:text-rose-700 transition-opacity"
                title="Xoá ca trực"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        )
      })}
    </>
  )
}

function RecordsTab({
  appointments,
  isLoading,
}: {
  appointments: import('@/types/api').Appointment[]
  isLoading: boolean
}) {
  if (isLoading) return <div className="text-sm text-slate-500">Đang tải…</div>
  if (appointments.length === 0) {
    return <div className="text-sm text-slate-500">Chưa có ca khám nào trong tuần này.</div>
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
          <tr>
            <th className="text-left px-3 py-2">Thời gian</th>
            <th className="text-left py-2">Lý do</th>
            <th className="text-left py-2">Trạng thái</th>
            <th className="text-left py-2">STT</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {appointments.map((a) => (
            <tr key={a.id} className="hover:bg-slate-50">
              <td className="px-3 py-3 font-mono">
                {format(new Date(a.scheduled_datetime), 'dd/MM/yyyy HH:mm')}
              </td>
              <td className="py-3 truncate max-w-[300px]">{a.reason || '—'}</td>
              <td className="py-3 text-slate-600 capitalize">{a.status?.replace('_', ' ')}</td>
              <td className="py-3 font-mono">{a.queue_number ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function StatsTab({
  month,
  setMonth,
  stats,
  isLoading,
}: {
  month: string
  setMonth: (v: string) => void
  stats?: import('@/lib/api').DoctorStats
  isLoading: boolean
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <label className="text-sm text-slate-500">Tháng:</label>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
        />
      </div>

      {isLoading ? (
        <div className="text-sm text-slate-500">Đang tải KPI…</div>
      ) : !stats ? (
        <div className="text-sm text-slate-500">Chưa có dữ liệu.</div>
      ) : (
        <div className="grid md:grid-cols-3 gap-4">
          <KpiCard label="Ca khám / tháng" value={stats.appointments.toString()} />
          <KpiCard label="Doanh thu" value={fmtVNDShort(stats.revenue)} />
          <KpiCard
            label="Tỷ lệ no-show"
            value={`${(stats.no_show_rate * 100).toFixed(1)}%`}
            sub={`${stats.no_shows}/${stats.appointments}`}
          />
          <KpiCard label="Hoàn tất" value={stats.completed.toString()} sub={`${stats.cancelled} bị huỷ`} />
        </div>
      )}
    </div>
  )
}

function KpiCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="p-4 bg-slate-50 rounded-xl">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
      {sub && <div className="text-xs text-slate-500 mt-0.5">{sub}</div>}
    </div>
  )
}

function AddShiftModal({
  open,
  onClose,
  doctorId,
}: {
  open: boolean
  onClose: () => void
  doctorId: string
}) {
  const qc = useQueryClient()
  const [form, setForm] = useState<DoctorShiftCreate>({
    weekday: 0,
    start_time: '08:00',
    end_time: '12:00',
    note: '',
  })

  const createShift = useMutation({
    mutationFn: (data: DoctorShiftCreate) => doctorsAPI.createShift(doctorId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.doctors.shifts(doctorId) })
      toast.success('Đã đăng ký ca trực.')
      onClose()
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Đăng ký ca trực thất bại.')),
  })

  return (
    <Modal open={open} onClose={onClose} title="Đăng ký ca trực" size="md">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (form.end_time <= form.start_time) {
            toast.error('Giờ kết thúc phải sau giờ bắt đầu.')
            return
          }
          createShift.mutate(form)
        }}
        className="space-y-4"
      >
        <div>
          <label className="text-sm font-medium">Thứ trong tuần</label>
          <select
            value={form.weekday}
            onChange={(e) => setForm((f) => ({ ...f, weekday: Number(e.target.value) }))}
            className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          >
            {['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'].map((label, i) => (
              <option key={i} value={i}>{label}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-medium">Giờ bắt đầu</label>
            <input
              type="time"
              value={form.start_time}
              onChange={(e) => setForm((f) => ({ ...f, start_time: e.target.value }))}
              required
              className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Giờ kết thúc</label>
            <input
              type="time"
              value={form.end_time}
              onChange={(e) => setForm((f) => ({ ...f, end_time: e.target.value }))}
              required
              className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="text-sm font-medium">Ghi chú (tuỳ chọn)</label>
          <input
            type="text"
            value={form.note ?? ''}
            onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
            placeholder="VD: Ca sáng, phòng 102"
            className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-lg"
          >
            Huỷ
          </button>
          <button
            type="submit"
            disabled={createShift.isPending}
            className="px-4 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-60"
          >
            {createShift.isPending ? 'Đang lưu…' : 'Đăng ký'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
