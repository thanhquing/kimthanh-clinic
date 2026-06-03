'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import {
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  UserCheck,
  X,
} from 'lucide-react'

import { Modal, ConfirmDialog } from '@/components/ui/modal'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import AppointmentForm from '@/components/forms/AppointmentForm'

import {
  useAppointmentList,
  useCreateAppointment,
  useUpdateAppointment,
} from '@/hooks/use-appointments'
import { useDoctorList } from '@/hooks/use-doctors'
import { usePatientList } from '@/hooks/use-patients'
import { appointmentsAPI } from '@/lib/api'
import { qk } from '@/lib/query-keys'
import { getApiErrorMessage } from '@/lib/api-error'
import { ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { Can } from '@/components/auth/Can'
import { PERMISSIONS } from '@/lib/permissions'
import type {
  Appointment,
  AppointmentCreate,
  AppointmentUpdate,
  AppointmentStatusEnum,
} from '@/types'

type ViewMode = 'list' | 'calendar'
type StatusFilter = AppointmentStatusEnum | 'all'

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'scheduled', label: 'SCHEDULED' },
  { value: 'confirmed', label: 'CONFIRMED' },
  { value: 'in_progress', label: 'IN_PROGRESS' },
  { value: 'completed', label: 'COMPLETED' },
  { value: 'cancelled', label: 'CANCELLED' },
  { value: 'no_show', label: 'NO_SHOW' },
]

const STATUS_BADGE_CLS: Record<string, string> = {
  scheduled: 'bg-slate-100 text-slate-700',
  confirmed: 'bg-violet-100 text-violet-700',
  in_progress: 'bg-amber-100 text-amber-700',
  completed: 'bg-emerald-100 text-emerald-700',
  cancelled: 'bg-rose-100 text-rose-700',
  no_show: 'bg-rose-100 text-rose-700',
}

const HOUR_ROWS = [
  '07:00', '07:30', '08:00', '08:30', '09:00', '09:30',
  '10:00', '10:30', '11:00', '11:30',
  '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00',
]

function startOfWeek(d: Date): Date {
  const out = new Date(d)
  const day = out.getDay()
  const diff = day === 0 ? -6 : 1 - day
  out.setDate(out.getDate() + diff)
  out.setHours(0, 0, 0, 0)
  return out
}

function addDays(d: Date, n: number): Date {
  const out = new Date(d)
  out.setDate(out.getDate() + n)
  return out
}

function hourKey(d: Date): string {
  // Snap to nearest 30-minute grid row to match HOUR_ROWS.
  const m = d.getMinutes() >= 30 ? 30 : 0
  return `${String(d.getHours()).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export default function AppointmentsPage() {
  const router = useRouter()
  const qc = useQueryClient()

  // ── State ────────────────────────────────────────────────────────────────
  const [view, setView] = useState<ViewMode>('list')
  const [doctorFilter, setDoctorFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [fromDate, setFromDate] = useState<string>('')
  const [toDate, setToDate] = useState<string>('')

  const [weekStart, setWeekStart] = useState<Date>(() => startOfWeek(new Date()))

  const [addOpen, setAddOpen] = useState(false)
  const [editing, setEditing] = useState<Appointment | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null)

  // ── Queries ──────────────────────────────────────────────────────────────
  const listParams = useMemo(() => {
    const p: Record<string, unknown> = {}
    if (doctorFilter !== 'all') p.doctor_id = Number(doctorFilter)
    if (statusFilter !== 'all') p.status_filter = statusFilter
    if (fromDate) p.start_date = new Date(fromDate).toISOString()
    if (toDate) {
      const end = new Date(toDate)
      end.setHours(23, 59, 59, 999)
      p.end_date = end.toISOString()
    }
    if (view === 'calendar') {
      p.start_date = weekStart.toISOString()
      p.end_date = addDays(weekStart, 7).toISOString()
    }
    return p
  }, [doctorFilter, statusFilter, fromDate, toDate, view, weekStart])

  const apptsQ = useAppointmentList(listParams as Record<string, never>)
  const { data: doctors = [] } = useDoctorList()
  const { data: patients = [] } = usePatientList()

  const doctorById = useMemo(() => {
    const m = new Map<number, string>()
    for (const d of doctors) m.set(d.id, `BS. ${d.last_name} ${d.first_name}`.trim())
    return m
  }, [doctors])

  const patientById = useMemo(() => {
    const m = new Map<number, string>()
    for (const p of patients) m.set(p.id, `${p.last_name} ${p.first_name}`.trim())
    return m
  }, [patients])

  // ── Mutations ────────────────────────────────────────────────────────────
  const createAppt = useCreateAppointment()
  const updateAppt = useUpdateAppointment()

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: AppointmentStatusEnum }) =>
      appointmentsAPI.updateStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.appointments.all }),
  })

  const checkIn = useMutation({
    mutationFn: (id: number) => appointmentsAPI.checkIn(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.appointments.all }),
  })

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleCreate = async (data: AppointmentCreate | AppointmentUpdate) => {
    try {
      await createAppt.mutateAsync(data as AppointmentCreate)
      setAddOpen(false)
      toast.success('Đã tạo lịch hẹn.')
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Tạo lịch hẹn thất bại.'))
    }
  }

  const handleUpdate = async (data: AppointmentCreate | AppointmentUpdate) => {
    if (!editing) return
    try {
      await updateAppt.mutateAsync({ id: editing.id, data: data as AppointmentUpdate })
      setEditing(null)
      toast.success('Đã cập nhật lịch hẹn.')
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Cập nhật thất bại.'))
    }
  }

  const handleStatusChange = (appt: Appointment, status: AppointmentStatusEnum, successMsg: string) => {
    updateStatus.mutate(
      { id: appt.id, status },
      {
        onSuccess: () => toast.success(successMsg),
        onError: (err) => toast.error(getApiErrorMessage(err, 'Đổi trạng thái thất bại.')),
      },
    )
  }

  const handleCheckIn = (appt: Appointment) => {
    checkIn.mutate(appt.id, {
      onSuccess: (res) =>
        toast.success(
          `Đã check-in ${res.patient_name}${res.queue_number ? ` · ${res.queue_number}` : ''}`,
        ),
      onError: (err) => toast.error(getApiErrorMessage(err, 'Check-in thất bại.')),
    })
  }

  const handleCancel = () => {
    if (!cancelTarget) return
    updateStatus.mutate(
      { id: cancelTarget.id, status: 'cancelled' },
      {
        onSuccess: () => {
          setCancelTarget(null)
          toast.success('Đã huỷ lịch hẹn.')
        },
        onError: (err) => toast.error(getApiErrorMessage(err, 'Huỷ thất bại.')),
      },
    )
  }

  const appointments = apptsQ.data ?? []

  return (
    <main className="p-6 space-y-5 max-w-[1300px] mx-auto">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex justify-between items-center flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold">Lịch hẹn</h2>
          <p className="text-sm text-slate-500">Quản lý toàn bộ lịch khám</p>
        </div>
        <div className="flex gap-2">
          <div className="bg-white border border-slate-200 rounded-lg p-1 flex text-sm">
            <button
              onClick={() => setView('list')}
              className={cn(
                'px-3 py-1.5 rounded transition-colors',
                view === 'list' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100',
              )}
            >
              List
            </button>
            <button
              onClick={() => setView('calendar')}
              className={cn(
                'px-3 py-1.5 rounded transition-colors',
                view === 'calendar' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100',
              )}
            >
              Calendar
            </button>
          </div>
          <Can permission={PERMISSIONS.APPOINTMENTS_CREATE}>
            <button
              onClick={() => setAddOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-lg font-semibold flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Lịch hẹn mới
            </button>
          </Can>
        </div>
      </div>

      {/* ── Filter bar ─────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-2">
        <select
          value={doctorFilter}
          onChange={(e) => setDoctorFilter(e.target.value)}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
        >
          <option value="all">Tất cả bác sĩ</option>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              BS. {d.last_name} {d.first_name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        {view === 'list' && (
          <>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
              aria-label="Từ ngày"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
              aria-label="Đến ngày"
            />
            {(fromDate || toDate || doctorFilter !== 'all' || statusFilter !== 'all') && (
              <button
                onClick={() => {
                  setFromDate('')
                  setToDate('')
                  setDoctorFilter('all')
                  setStatusFilter('all')
                }}
                className="text-sm text-slate-500 hover:text-slate-900"
              >
                Xoá bộ lọc
              </button>
            )}
          </>
        )}
      </div>

      {/* ── List view ──────────────────────────────────────────────────── */}
      {view === 'list' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {apptsQ.isPending ? (
            <div className="p-10 flex items-center justify-center">
              <LoadingSpinner />
            </div>
          ) : appointments.length === 0 ? (
            <div className="p-10 text-center text-slate-500">
              Không có lịch hẹn phù hợp với bộ lọc hiện tại.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="text-left px-5 py-3">Mã</th>
                    <th className="text-left">Bệnh nhân</th>
                    <th className="text-left">Bác sĩ</th>
                    <th className="text-left">Thời gian</th>
                    <th className="text-left">Kênh</th>
                    <th className="text-left">STT</th>
                    <th className="text-left">Trạng thái</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {appointments.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-mono text-xs">{a.appointment_id}</td>
                      <td className="font-medium">
                        {patientById.get(a.patient_id) ?? `BN #${a.patient_id}`}
                      </td>
                      <td className="text-slate-600">
                        {doctorById.get(a.doctor_id) ?? `BS #${a.doctor_id}`}
                      </td>
                      <td>{format(new Date(a.scheduled_datetime), 'dd/MM HH:mm')}</td>
                      <td>
                        <span className="text-xs px-2 py-0.5 bg-slate-100 rounded">
                          {a.booking_channel ?? '—'}
                        </span>
                      </td>
                      <td className="font-mono">{a.queue_number ?? '—'}</td>
                      <td>
                        <span
                          className={cn(
                            'inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold',
                            STATUS_BADGE_CLS[a.status] ?? 'bg-slate-100 text-slate-700',
                          )}
                        >
                          {a.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="text-right pr-5">
                        <RowActions
                          appt={a}
                          patientName={patientById.get(a.patient_id) ?? `BN #${a.patient_id}`}
                          onEdit={() => setEditing(a)}
                          onConfirm={() => handleStatusChange(a, 'confirmed', 'Đã xác nhận lịch hẹn.')}
                          onCheckIn={() => handleCheckIn(a)}
                          onReschedule={() => setEditing(a)}
                          onCancel={() => setCancelTarget(a)}
                          onOpenPatient={() => router.push(`${ROUTES.PATIENTS}/${a.patient_id}`)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Calendar view ──────────────────────────────────────────────── */}
      {view === 'calendar' && (
        <CalendarView
          weekStart={weekStart}
          setWeekStart={setWeekStart}
          appointments={appointments}
          isLoading={apptsQ.isPending}
          onPick={(a) => setEditing(a)}
        />
      )}

      {/* ── Modals ─────────────────────────────────────────────────────── */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Tạo lịch hẹn mới"
        subtitle="Hệ thống sẽ tự động gán số thứ tự khi bệnh nhân check-in."
        size="xl"
      >
        <AppointmentForm
          patients={patients}
          doctors={doctors}
          onAppointmentAdded={handleCreate}
          onCancel={() => setAddOpen(false)}
        />
      </Modal>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing ? `Sửa lịch hẹn ${editing.appointment_id}` : ''}
        size="xl"
      >
        {editing && (
          <AppointmentForm
            appointment={editing}
            patients={patients}
            doctors={doctors}
            onAppointmentAdded={handleUpdate}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={cancelTarget !== null}
        onClose={() => setCancelTarget(null)}
        title="Huỷ lịch hẹn?"
        message={
          cancelTarget ? (
            <>
              Huỷ lịch <b>{cancelTarget.appointment_id}</b>? Trạng thái sẽ chuyển sang CANCELLED.
            </>
          ) : ''
        }
        confirmText="Huỷ lịch"
        variant="danger"
        loading={updateStatus.isPending}
        onConfirm={handleCancel}
      />
    </main>
  )
}

// ── Row action menu ──────────────────────────────────────────────────────────

interface RowActionsProps {
  appt: Appointment
  patientName: string
  onEdit: () => void
  onConfirm: () => void
  onCheckIn: () => void
  onReschedule: () => void
  onCancel: () => void
  onOpenPatient: () => void
}

function RowActions({
  appt,
  onEdit,
  onConfirm,
  onCheckIn,
  onReschedule,
  onCancel,
  onOpenPatient,
}: RowActionsProps) {
  const terminal = appt.status === 'completed' || appt.status === 'cancelled' || appt.status === 'no_show'
  const alreadyCheckedIn = !!appt.check_in_time
  const isPending = appt.status === 'scheduled'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="text-slate-500 hover:text-blue-600 inline-flex items-center justify-center w-8 h-8 rounded hover:bg-slate-100"
          aria-label="Thao tác"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem onClick={onOpenPatient}>
          <UserCheck className="w-4 h-4 mr-2" /> Xem bệnh nhân
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onEdit}>
          <Pencil className="w-4 h-4 mr-2" /> Chỉnh sửa
        </DropdownMenuItem>
        {isPending && (
          <DropdownMenuItem onClick={onConfirm}>
            <Check className="w-4 h-4 mr-2" /> Xác nhận
          </DropdownMenuItem>
        )}
        {!terminal && !alreadyCheckedIn && (
          <DropdownMenuItem onClick={onCheckIn}>
            <CalendarPlus className="w-4 h-4 mr-2" /> Check-in (cấp STT)
          </DropdownMenuItem>
        )}
        {!terminal && (
          <DropdownMenuItem onClick={onReschedule}>
            <RotateCcw className="w-4 h-4 mr-2" /> Dời lịch
          </DropdownMenuItem>
        )}
        {!terminal && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onCancel} className="text-rose-600 focus:text-rose-700">
              <X className="w-4 h-4 mr-2" /> Huỷ lịch hẹn
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// ── Calendar view ────────────────────────────────────────────────────────────

interface CalendarViewProps {
  weekStart: Date
  setWeekStart: (d: Date) => void
  appointments: Appointment[]
  isLoading: boolean
  onPick: (a: Appointment) => void
}

const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

function CalendarView({ weekStart, setWeekStart, appointments, isLoading, onPick }: CalendarViewProps) {
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])

  // Bucket: dayKey (Mon=0..Sun=6) → hourKey ("HH:MM") → appointments[]
  const grid = useMemo(() => {
    const m: Record<number, Record<string, Appointment[]>> = {}
    for (const a of appointments) {
      const d = new Date(a.scheduled_datetime)
      const jsDay = d.getDay()                         // 0=Sun..6=Sat
      const colIdx = jsDay === 0 ? 6 : jsDay - 1       // shift to Mon=0..Sun=6
      // Only include if inside this week.
      const dayStart = new Date(weekStart)
      dayStart.setDate(weekStart.getDate() + colIdx)
      if (d.toDateString() !== dayStart.toDateString()) continue
      const hr = hourKey(d)
      m[colIdx] = m[colIdx] ?? {}
      ;(m[colIdx][hr] = m[colIdx][hr] ?? []).push(a)
    }
    return m
  }, [appointments, weekStart])

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 overflow-auto">
      <div className="flex justify-between items-center mb-3 gap-3 flex-wrap">
        <div className="flex gap-2 items-center">
          <button
            onClick={() => setWeekStart(addDays(weekStart, -7))}
            className="px-3 py-1.5 text-sm bg-slate-100 hover:bg-slate-200 rounded-lg"
            aria-label="Tuần trước"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="px-3 py-1.5 text-sm font-semibold">
            Tuần {format(weekStart, 'dd/MM')} — {format(addDays(weekStart, 6), 'dd/MM/yyyy')}
          </div>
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
      </div>

      {isLoading ? (
        <div className="p-10 flex items-center justify-center">
          <LoadingSpinner />
        </div>
      ) : (
        <div className="grid grid-cols-8 text-xs min-w-[700px]">
          <div></div>
          {WEEKDAY_LABELS.map((d, i) => (
            <div key={d} className="text-center font-semibold p-2 border-b border-slate-200">
              {d} <span className="text-slate-500 font-normal">{format(days[i], 'dd/MM')}</span>
            </div>
          ))}
          {HOUR_ROWS.map((hr) => (
            <CalendarRow key={hr} hour={hr} grid={grid} onPick={onPick} />
          ))}
        </div>
      )}
    </div>
  )
}

function CalendarRow({
  hour,
  grid,
  onPick,
}: {
  hour: string
  grid: Record<number, Record<string, Appointment[]>>
  onPick: (a: Appointment) => void
}) {
  return (
    <>
      <div className="border-t border-slate-100 p-1 text-right pr-2 text-slate-500 font-mono">{hour}</div>
      {Array.from({ length: 7 }).map((_, dayIdx) => {
        const items = grid[dayIdx]?.[hour] ?? []
        return (
          <div key={`${dayIdx}-${hour}`} className="border-t border-l border-slate-100 h-10 p-0.5">
            {items.slice(0, 1).map((a) => (
              <button
                key={a.id}
                onClick={() => onPick(a)}
                title={`${a.appointment_id} · ${a.reason}`}
                className={cn(
                  'text-[10px] text-white rounded px-1 py-0.5 truncate h-full w-full flex items-center text-left',
                  a.queue_type === 'PRIORITY' ? 'bg-amber-500' : 'bg-blue-600',
                )}
              >
                {a.queue_number ?? a.appointment_id.slice(-4)}
              </button>
            ))}
            {items.length > 1 && (
              <div className="text-[9px] text-slate-500 px-1">+{items.length - 1}</div>
            )}
          </div>
        )
      })}
    </>
  )
}
