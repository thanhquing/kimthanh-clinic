'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { Check, Printer, QrCode, Receipt, Sparkles, X } from 'lucide-react'

import { useAuth } from '@/hooks/use-auth'
import { useCallNext, useNoShow, useRoomDisplay } from '@/hooks/use-queue'
import { useQueueWebSocket } from '@/hooks/use-queue-websocket'
import { usePatientRecords } from '@/hooks/use-records'
import { useClinicSettings } from '@/hooks/use-settings'
import { appointmentsAPI, recordsAPI } from '@/lib/api'
import { getApiErrorMessage } from '@/lib/api-error'
import { qk } from '@/lib/query-keys'
import { cn } from '@/lib/utils'
import { ROUTES } from '@/lib/constants'
import { printWithSize } from '@/lib/print'
import PrescriptionSheet from '@/components/print/PrescriptionSheet'
import type { QueuePatientBase, StockAvailabilityIssue } from '@/types'

import QRCodeModal from '@/components/consultation/QRCodeModal'
import { DrugAutocomplete, type DrugPickResult } from '@/components/consultation/DrugAutocomplete'
import { Icd10Autocomplete } from '@/components/consultation/Icd10Autocomplete'
import StockInsufficientDialog from '@/components/consultation/StockInsufficientDialog'
import { useLanguage } from '@/hooks/use-language'

type TabKey = 'symptoms' | 'history' | 'recent' | 'new'

interface PrescriptionLine {
  id: string
  drug_name: string
  dosage: string
  frequency: string
  duration: string
  // TASK-UI-19.5 Sprint 3 — present when the picked drug is linked to a managed
  // inventory item. ``qty`` is what gets auto-dispensed on save (FIFO BE-side).
  // Computed from dosage/frequency/duration heuristically; doctor can override.
  inventory_item_id?: number | null
  qty?: number
}

interface FormState {
  chief_complaint: string
  diagnosis: string
  treatment_plan: string
  prescription: PrescriptionLine[]
  notes: string
}

const EMPTY_FORM: FormState = {
  chief_complaint: '',
  diagnosis: '',
  treatment_plan: '',
  prescription: [],
  notes: '',
}

function calcAge(dob: string | null | undefined): number | null {
  if (!dob) return null
  const d = new Date(dob)
  if (Number.isNaN(d.getTime())) return null
  const diff = Date.now() - d.getTime()
  return Math.floor(diff / (365.25 * 24 * 3600 * 1000))
}

function genderLabel(g: string | null | undefined): string {
  if (g === 'male') return 'Nam'
  if (g === 'female') return 'Nữ'
  return g ? 'Khác' : '—'
}

function formatPrescription(lines: PrescriptionLine[]): string {
  if (lines.length === 0) return ''
  return lines
    .map((l, i) => `${i + 1}. ${l.drug_name} — ${l.dosage} × ${l.frequency} × ${l.duration}`)
    .join('\n')
}

// Extract the first integer in a Vietnamese-y string (e.g. "1 viên" → 1, "3 lần/ngày" → 3).
// Returns ``fallback`` if no integer is found.
function firstInt(s: string | null | undefined, fallback: number): number {
  if (!s) return fallback
  const m = s.match(/\d+/)
  return m ? Math.max(1, parseInt(m[0], 10)) : fallback
}

// Compute the total qty to dispense for a prescription line. Heuristic:
//   dosage_per_dose × doses_per_day × duration_days.
// Doctor can override the result in the inline qty input.
function computeQty(line: { dosage: string; frequency: string; duration: string }): number {
  const dosePerDose = firstInt(line.dosage, 1)
  const dosesPerDay = firstInt(line.frequency, 1)
  const days = firstInt(line.duration, 1)
  return dosePerDose * dosesPerDay * days
}

// Pull StockAvailabilityIssue[] out of a 4045 STOCK_INSUFFICIENT error if the
// BE attached one. Returns null when this isn't a 4045 (or details missing).
function extractStockIssues(err: unknown): StockAvailabilityIssue[] | null {
  if (!(err instanceof Error) || !('errorCode' in err)) return null
  const e = err as Error & { errorCode?: number | null; details?: Record<string, unknown> }
  if (e.errorCode !== 4045) return null
  const issues = e.details?.issues
  return Array.isArray(issues) ? (issues as StockAvailabilityIssue[]) : []
}

export default function ConsultationPage() {
  const router = useRouter()
  const qc = useQueryClient()
  const { user, isLoading: authLoading } = useAuth()
  const { data: clinic } = useClinicSettings()

  const doctorId = user?.doctor_id ? String(user.doctor_id) : null

  useQueueWebSocket(doctorId ?? '')
  const { data: roomDisplay, isPending: roomLoading } = useRoomDisplay(doctorId)
  const callNext = useCallNext()
  const noShow = useNoShow(doctorId ?? undefined)

  const [selectedPatient, setSelectedPatient] = useState<QueuePatientBase | null>(null)
  const [tab, setTab] = useState<TabKey>('new')
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [shareOpen, setShareOpen] = useState(false)
  const [stockIssues, setStockIssues] = useState<StockAvailabilityIssue[] | null>(null)

  const currentPatient = roomDisplay?.current_patient ?? null
  const waitingPatients = roomDisplay?.waiting_patients ?? []
  const activePatient = selectedPatient ?? currentPatient
  const isCurrent = activePatient?.appointment_id === currentPatient?.appointment_id && activePatient != null

  // Reset the EHR form whenever the active patient changes.
  useEffect(() => {
    setForm({
      ...EMPTY_FORM,
      chief_complaint: activePatient?.reason ?? activePatient?.symptoms ?? '',
    })
    setTab('new')
  }, [activePatient?.appointment_id])

  const records = usePatientRecords(activePatient?.patient_pk ?? null)
  const recentRecords = useMemo(() => (records.data ?? []).slice(0, 10), [records.data])

  const createRecord = useMutation({
    mutationFn: () => {
      if (!activePatient?.patient_pk) throw new Error('Thiếu patient_id')
      if (!doctorId) throw new Error('Tài khoản chưa được gắn với bác sĩ')
      // Only lines with a linked inventory item + positive qty contribute to the
      // auto-deduct payload. Free-text prescriptions (e.g. for drugs not yet
      // registered in inventory) still save to ``prescription_notes`` but skip
      // stock movement.
      const dispensed_items = form.prescription
        .filter((p) => p.inventory_item_id != null && (p.qty ?? 0) > 0)
        .map((p) => ({ item_id: p.inventory_item_id as number, qty: p.qty as number }))

      return recordsAPI.create({
        patient_id: activePatient.patient_pk,
        doctor_id: Number(doctorId),
        visit_date: format(new Date(), 'yyyy-MM-dd'),
        chief_complaint: form.chief_complaint || undefined,
        diagnosis: form.diagnosis,
        treatment_plan: form.treatment_plan || undefined,
        prescription_notes: formatPrescription(form.prescription) || undefined,
        notes: form.notes || undefined,
        ...(dispensed_items.length > 0 ? { dispensed_items } : {}),
      })
    },
  })

  const handleAddDrug = (pick: DrugPickResult) => {
    const { drug, inventory } = pick
    const dosage = drug.default_dosage ?? ''
    const frequency = drug.default_frequency ?? ''
    const duration = drug.default_duration ?? ''
    setForm((f) => ({
      ...f,
      prescription: [
        ...f.prescription,
        {
          id: `${drug.id}-${Date.now()}`,
          drug_name: drug.name,
          dosage,
          frequency,
          duration,
          inventory_item_id: inventory?.id ?? null,
          qty: inventory ? computeQty({ dosage, frequency, duration }) : undefined,
        },
      ],
    }))
  }

  const updateRx = (id: string, field: keyof PrescriptionLine, value: string) => {
    setForm((f) => ({
      ...f,
      prescription: f.prescription.map((p) => {
        if (p.id !== id) return p
        const next: PrescriptionLine = { ...p, [field]: value as never }
        // Re-derive qty from dosage/frequency/duration unless the doctor is
        // editing qty directly — but ONLY if there's an inventory link.
        if (
          (field === 'dosage' || field === 'frequency' || field === 'duration') &&
          next.inventory_item_id != null
        ) {
          next.qty = computeQty(next)
        }
        return next
      }),
    }))
  }

  const updateQty = (id: string, qty: number) => {
    setForm((f) => ({
      ...f,
      prescription: f.prescription.map((p) =>
        p.id === id ? { ...p, qty: Number.isFinite(qty) && qty > 0 ? Math.floor(qty) : undefined } : p,
      ),
    }))
  }

  const removeRx = (id: string) => {
    setForm((f) => ({ ...f, prescription: f.prescription.filter((p) => p.id !== id) }))
  }

  const saveRecord = async (): Promise<boolean> => {
    if (!form.diagnosis.trim()) {
      toast.error('Vui lòng nhập chẩn đoán trước khi lưu hồ sơ.')
      return false
    }
    try {
      await createRecord.mutateAsync()
      qc.invalidateQueries({ queryKey: qk.records.byPatient(activePatient!.patient_pk!) })
      // Inventory totals + stats moved; let the autocomplete/dashboard refetch.
      qc.invalidateQueries({ queryKey: qk.inventory.all })
      toast.success('Đã lưu hồ sơ khám.')
      return true
    } catch (err) {
      // STOCK_INSUFFICIENT (4045) — surface a structured dialog listing each
      // shortfall so the doctor can adjust the prescription before retrying.
      const issues = extractStockIssues(err)
      if (issues) {
        setStockIssues(issues)
        return false
      }
      toast.error(getApiErrorMessage(err, 'Lưu hồ sơ thất bại.'))
      return false
    }
  }

  const finishVisit = async () => {
    if (!isCurrent || !doctorId) return
    const ok = await saveRecord()
    if (!ok) return
    // Mark appointment COMPLETED and call the next patient via existing queue endpoint.
    callNext.mutate(doctorId, {
      onSuccess: () => {
        setSelectedPatient(null)
        toast.success('Đã hoàn tất khám và gọi người tiếp theo.')
      },
      onError: (err) => toast.error(getApiErrorMessage(err, 'Không thể gọi bệnh nhân tiếp theo.')),
    })
  }

  // Draft-print the prescription from the *current* form state. The record is
  // not saved yet, so we use a placeholder `RX-DRAFT-{ts}` id. The typical
  // doctor flow is to print AFTER "Hoàn tất khám" (which saves), but allowing
  // a draft print is acceptable for a clinic workflow tool (not a regulated
  // audit system).
  const canPrintRx =
    form.prescription.length > 0 && form.diagnosis.trim().length > 0 && activePatient != null

  const handlePrintRx = () => {
    if (!canPrintRx) return
    printWithSize('a5')
  }

  const createInvoice = async () => {
    if (!activePatient?.appointment_pk) return
    const ok = await saveRecord()
    if (!ok) return
    // Bill detail/new flow is built in TASK-UI-15; pass appointment id via query so the page can prefill.
    router.push(`${ROUTES.BILLING}?appointment_id=${activePatient.appointment_pk}`)
  }

  // ── Loading & link-doctor guards ────────────────────────────────────────────
  if (authLoading) return <div className="p-8 text-slate-500">Đang xác thực…</div>

  if (!doctorId) {
    return (
      <div className="p-8">
        <div className="max-w-md bg-amber-50 border border-amber-200 rounded-2xl p-6">
          <Sparkles className="w-6 h-6 text-amber-600 mb-2" />
          <h2 className="font-bold text-amber-900 mb-1">Tài khoản chưa được gắn với bác sĩ</h2>
          <p className="text-sm text-amber-800">
            Quản trị viên cần gắn user của bạn với một bác sĩ qua{' '}
            <code className="bg-amber-100 px-1 rounded">POST /auth/users/{`{id}`}/link-doctor</code>{' '}
            trước khi vào phòng khám.
          </p>
        </div>
      </div>
    )
  }

  return (
    <main className="p-6 max-w-[1300px] mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* ── LEFT 3/5: patient header + tabs + EHR form ───────────────────── */}
        <section className="lg:col-span-3 space-y-5">
          <PatientHeader patient={activePatient} isCurrent={isCurrent} />

          <div className="bg-white rounded-2xl border border-slate-200">
            <div className="flex gap-1 px-3 pt-3 border-b border-slate-200 overflow-x-auto">
              <TabBtn current={tab} k="symptoms" onClick={setTab}>Triệu chứng</TabBtn>
              <TabBtn current={tab} k="history" onClick={setTab}>Tiền sử / Dị ứng</TabBtn>
              <TabBtn current={tab} k="recent" onClick={setTab}>EHR gần đây</TabBtn>
              <TabBtn current={tab} k="new" onClick={setTab}>📝 Tạo hồ sơ mới</TabBtn>
            </div>
            <div className="p-5">
              {!activePatient && (
                <div className="text-slate-400 text-sm">Chọn một bệnh nhân ở danh sách chờ để bắt đầu.</div>
              )}

              {activePatient && tab === 'symptoms' && (
                <p className="text-sm text-slate-700 whitespace-pre-line">
                  {activePatient.symptoms || activePatient.reason || 'Bệnh nhân chưa cung cấp triệu chứng.'}
                </p>
              )}

              {activePatient && tab === 'history' && (
                <div className="space-y-2 text-sm">
                  {activePatient.allergies ? (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-800">
                      <b>⚠️ Dị ứng:</b> {activePatient.allergies}
                    </div>
                  ) : (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-600">
                      Không ghi nhận dị ứng.
                    </div>
                  )}
                  <div>
                    <b>Tiền sử:</b> {activePatient.medical_history || 'Không ghi nhận.'}
                  </div>
                </div>
              )}

              {activePatient && tab === 'recent' && (
                <>
                  {records.isPending ? (
                    <div className="text-sm text-slate-500">Đang tải lịch sử khám…</div>
                  ) : recentRecords.length === 0 ? (
                    <div className="text-sm text-slate-500">Chưa có hồ sơ khám trước đó.</div>
                  ) : (
                    <ul className="divide-y divide-slate-100 text-sm">
                      {recentRecords.map((r) => (
                        <li key={r.id} className="py-3 flex justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 truncate">{r.diagnosis}</div>
                            <div className="text-xs text-slate-500 truncate">
                              {r.chief_complaint || r.treatment_plan || '—'}
                            </div>
                          </div>
                          <span className="text-xs text-slate-500 whitespace-nowrap">
                            {format(new Date(r.visit_date), 'dd/MM/yyyy')}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}

              {activePatient && tab === 'new' && (
                <NewRecordForm
                  form={form}
                  setForm={setForm}
                  onAddDrug={handleAddDrug}
                  onUpdateRx={updateRx}
                  onUpdateQty={updateQty}
                  onRemoveRx={removeRx}
                />
              )}
            </div>
          </div>

          {/* Sticky action bar */}
          {activePatient && isCurrent && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex gap-3 sticky bottom-4 shadow-lg z-10">
              <button
                onClick={finishVisit}
                disabled={createRecord.isPending || callNext.isPending}
                className="flex-1 bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white font-bold py-3.5 rounded-xl flex items-center justify-center gap-2"
              >
                <Check className="w-5 h-5" />
                {createRecord.isPending || callNext.isPending ? 'Đang xử lý…' : 'Hoàn tất khám & Gọi tiếp theo'}
              </button>
              <button
                onClick={createInvoice}
                disabled={createRecord.isPending}
                className="px-5 bg-white border border-slate-300 hover:border-slate-400 font-semibold rounded-xl flex items-center gap-2"
              >
                <Receipt className="w-4 h-4" />
                Tạo hoá đơn
              </button>
              <button
                onClick={handlePrintRx}
                disabled={!canPrintRx}
                title="In đơn thuốc theo nội dung hiện tại (chưa cần lưu hồ sơ)"
                className="px-5 bg-white border border-slate-300 hover:border-slate-400 disabled:opacity-50 disabled:cursor-not-allowed font-semibold rounded-xl flex items-center gap-2"
              >
                <Printer className="w-4 h-4" />
                In đơn thuốc
              </button>
            </div>
          )}
        </section>

        {/* ── RIGHT 2/5: waiting queue ─────────────────────────────────────── */}
        <aside className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold">
                Đang chờ <span className="text-slate-400 text-sm">({waitingPatients.length})</span>
              </h3>
              <button
                onClick={() => setShareOpen(true)}
                className="text-xs flex items-center gap-1 px-3 py-1.5 bg-slate-900 text-white rounded-lg hover:bg-slate-800"
              >
                <QrCode className="w-3.5 h-3.5" />
                Chia sẻ TV
              </button>
            </div>
            {roomLoading ? (
              <div className="text-sm text-slate-500 py-4">Đang tải hàng đợi…</div>
            ) : waitingPatients.length === 0 ? (
              <div className="text-sm text-slate-500 py-4">Không có người chờ.</div>
            ) : (
              <ul className="space-y-2">
                {waitingPatients.map((p) => {
                  const isPriority = p.queue_type === 'PRIORITY'
                  const selected = selectedPatient?.appointment_id === p.appointment_id
                  return (
                    <li
                      key={p.appointment_id}
                      onClick={() => setSelectedPatient(p as QueuePatientBase)}
                      className={cn(
                        'flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors',
                        selected
                          ? 'border-blue-400 bg-blue-50'
                          : isPriority
                            ? 'border-amber-300 bg-amber-50 hover:bg-amber-100'
                            : 'border-slate-200 hover:bg-slate-50',
                      )}
                    >
                      <div className={cn('font-mono font-bold', isPriority ? 'text-amber-700' : 'text-slate-700')}>
                        {p.queue_number ?? '—'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">{p.patient_name}</div>
                        <div className="text-[11px] text-slate-500">
                          {p.check_in_time ? `CI ${format(new Date(p.check_in_time), 'HH:mm')}` : 'Chưa CI'}{' '}
                          · {isPriority ? 'Ưu tiên' : 'Bình thường'}
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          if (confirm(`Đánh dấu ${p.patient_name} không có mặt?`)) {
                            noShow.mutate(p.appointment_id)
                          }
                        }}
                        className="text-xs text-slate-400 hover:text-red-600"
                      >
                        Bỏ qua
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            {!currentPatient && waitingPatients.length > 0 && (
              <button
                onClick={() => callNext.mutate(doctorId)}
                disabled={callNext.isPending}
                className="mt-3 w-full text-sm px-3 py-2 bg-green-100 text-green-800 rounded-lg font-medium hover:bg-green-200 disabled:opacity-60"
              >
                Gọi người đầu tiên
              </button>
            )}
          </div>
        </aside>
      </div>

      <QRCodeModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        url={typeof window !== 'undefined' ? `${window.location.origin}/display/${doctorId}` : ''}
      />

      <StockInsufficientDialog
        open={stockIssues != null}
        issues={stockIssues ?? []}
        onClose={() => setStockIssues(null)}
      />

      {/* Draft prescription print — see `handlePrintRx` for the rationale. */}
      {canPrintRx && activePatient && (
        <div className="hidden print:block">
          <PrescriptionSheet
            clinic={{
              name: clinic?.name ?? 'Phòng khám Kim Thanh',
              address: clinic?.address ?? '',
              phone: clinic?.hotline ?? '',
            }}
            rx={{
              id: `RX-DRAFT-${Date.now()}`,
              date: format(new Date(), 'dd/MM/yyyy'),
              items: form.prescription.map((p) => ({
                name: p.drug_name,
                qty: p.qty ?? '—',
                instructions: [p.dosage, p.frequency, p.duration].filter(Boolean).join(' × '),
              })),
            }}
            patient={{
              name: activePatient.patient_name,
              age: calcAge(activePatient.date_of_birth),
              gender: genderLabel(activePatient.gender),
            }}
            diagnosis={form.diagnosis}
            doctor={{ name: user?.username ? `BS. ${user.username}` : 'Bác sĩ' }}
          />
        </div>
      )}
    </main>
  )
}

// ── Subcomponents ─────────────────────────────────────────────────────────────

function TabBtn({
  current,
  k,
  onClick,
  children,
}: {
  current: TabKey
  k: TabKey
  onClick: (k: TabKey) => void
  children: React.ReactNode
}) {
  const active = current === k
  return (
    <button
      onClick={() => onClick(k)}
      className={cn(
        'px-4 py-2.5 text-sm font-medium whitespace-nowrap',
        active ? 'border-b-2 border-blue-600 text-blue-600' : 'text-slate-600 hover:text-slate-900',
      )}
    >
      {children}
    </button>
  )
}

function PatientHeader({ patient, isCurrent }: { patient: QueuePatientBase | null; isCurrent: boolean }) {
  if (!patient) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 text-slate-500">
        Chưa có bệnh nhân được chọn.
      </div>
    )
  }
  const age = calcAge(patient.date_of_birth)
  const isPriority = patient.queue_type === 'PRIORITY'
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="font-mono text-5xl font-extrabold text-blue-600">{patient.queue_number ?? '—'}</div>
            {isPriority && (
              <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-bold bg-amber-100 text-amber-700">
                ⚡ ƯU TIÊN
              </span>
            )}
          </div>
          <div className="mt-2 text-xl font-bold">{patient.patient_name}</div>
          <div className="text-sm text-slate-500">
            {genderLabel(patient.gender)}
            {age !== null && ` · ${age} tuổi`}
            {patient.blood_group && ` · Nhóm máu ${patient.blood_group}`}
            {patient.phone && ` · ${patient.phone}`}
          </div>
        </div>
        <div className="text-right text-xs text-slate-500">
          {patient.check_in_time && <div>Check-in: {format(new Date(patient.check_in_time), 'HH:mm')}</div>}
          <div className="mt-1 flex items-center justify-end gap-2">
            {isCurrent ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-emerald-600 font-medium">Đang khám</span>
              </>
            ) : (
              <span className="text-slate-500">Đang chờ</span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

interface NewRecordFormProps {
  form: FormState
  setForm: React.Dispatch<React.SetStateAction<FormState>>
  onAddDrug: (pick: DrugPickResult) => void
  onUpdateRx: (id: string, field: keyof PrescriptionLine, value: string) => void
  onUpdateQty: (id: string, qty: number) => void
  onRemoveRx: (id: string) => void
}

function NewRecordForm({
  form,
  setForm,
  onAddDrug,
  onUpdateRx,
  onUpdateQty,
  onRemoveRx,
}: NewRecordFormProps) {
  const { t } = useLanguage()
  return (
    <div>
      <div className="grid md:grid-cols-2 gap-3">
        <label className="block md:col-span-2">
          <span className="text-sm font-medium">Lý do khám (chief complaint)</span>
          <input
            className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            value={form.chief_complaint}
            onChange={(e) => setForm((f) => ({ ...f, chief_complaint: e.target.value }))}
          />
        </label>
        <label className="block md:col-span-2">
          <span className="text-sm font-medium">Chẩn đoán *</span>
          <Icd10Autocomplete
            value={form.diagnosis}
            onChange={(v) => setForm((f) => ({ ...f, diagnosis: v }))}
          />
        </label>
        <label className="block md:col-span-2">
          <span className="text-sm font-medium">Kế hoạch điều trị</span>
          <textarea
            rows={2}
            className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            value={form.treatment_plan}
            onChange={(e) => setForm((f) => ({ ...f, treatment_plan: e.target.value }))}
          />
        </label>
      </div>

      <div className="mt-4">
        <div className="flex justify-between items-center mb-2 gap-3 flex-wrap">
          <span className="text-sm font-medium">Đơn thuốc</span>
          <div className="flex-1 max-w-sm">
            <DrugAutocomplete onPick={onAddDrug} />
          </div>
        </div>
        <table className="w-full text-sm border border-slate-200 rounded-lg overflow-hidden">
          <thead className="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="text-left p-2">Thuốc</th>
              <th className="text-left p-2">Liều</th>
              <th className="text-left p-2">Tần suất</th>
              <th className="text-left p-2">Thời gian</th>
              <th className="text-left p-2 w-20" title={t('consultation.rx.qtyColTitle')}>{t('consultation.rx.qtyCol')}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {form.prescription.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-3 text-xs text-slate-400 text-center">
                  Chưa kê thuốc. Tìm thuốc ở ô bên trên để thêm.
                </td>
              </tr>
            ) : (
              form.prescription.map((line) => (
                <tr key={line.id} className="border-t border-slate-200">
                  <td className="p-2 font-medium">{line.drug_name}</td>
                  <td className="p-2">
                    <input
                      className="w-full border border-slate-200 rounded px-2 py-1 text-xs"
                      value={line.dosage}
                      onChange={(e) => onUpdateRx(line.id, 'dosage', e.target.value)}
                    />
                  </td>
                  <td className="p-2">
                    <input
                      className="w-full border border-slate-200 rounded px-2 py-1 text-xs"
                      value={line.frequency}
                      onChange={(e) => onUpdateRx(line.id, 'frequency', e.target.value)}
                    />
                  </td>
                  <td className="p-2">
                    <input
                      className="w-full border border-slate-200 rounded px-2 py-1 text-xs"
                      value={line.duration}
                      onChange={(e) => onUpdateRx(line.id, 'duration', e.target.value)}
                    />
                  </td>
                  <td className="p-2">
                    {line.inventory_item_id != null ? (
                      <input
                        type="number"
                        min={1}
                        className="w-full border border-slate-200 rounded px-2 py-1 text-xs"
                        value={line.qty ?? ''}
                        onChange={(e) => onUpdateQty(line.id, Number(e.target.value))}
                        title={t('consultation.rx.qtyInputTitle')}
                      />
                    ) : (
                      <span className="text-[10px] text-slate-400" title={t('consultation.rx.unmanagedTitle')}>—</span>
                    )}
                  </td>
                  <td className="p-2 text-right">
                    <button
                      onClick={() => onRemoveRx(line.id)}
                      className="text-slate-400 hover:text-red-600"
                      aria-label="Xoá thuốc"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <label className="block mt-4">
        <span className="text-sm font-medium">Ghi chú nội bộ</span>
        <textarea
          rows={2}
          className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          value={form.notes}
          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
        />
      </label>
    </div>
  )
}
