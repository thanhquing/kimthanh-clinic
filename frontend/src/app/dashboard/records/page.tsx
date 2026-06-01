'use client'

import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Printer,
  Search,
  Trash2,
} from 'lucide-react'

import { Modal, ConfirmDialog } from '@/components/ui/modal'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { recordsAPI, type RecordSearchParams } from '@/lib/api'
import { useDoctorList } from '@/hooks/use-doctors'
import { usePatientList } from '@/hooks/use-patients'
import { useClinicSettings } from '@/hooks/use-settings'
import { qk } from '@/lib/query-keys'
import { getApiErrorMessage } from '@/lib/api-error'
import { cn } from '@/lib/utils'
import { printWithSize } from '@/lib/print'
import MedicalRecordSheet from '@/components/print/MedicalRecordSheet'
import PrescriptionSheet from '@/components/print/PrescriptionSheet'
import type { MedicalRecord, RecordCreate } from '@/types/api'

const PAGE_SIZE = 15

function fmtDateTime(d?: string | null): string {
  if (!d) return '—'
  const date = new Date(d)
  if (Number.isNaN(date.getTime())) return '—'
  return format(date, 'dd/MM/yyyy HH:mm')
}

function fmtDate(d?: string | null): string {
  if (!d) return '—'
  const date = new Date(d)
  if (Number.isNaN(date.getTime())) return '—'
  return format(date, 'dd/MM/yyyy')
}

/** Rough count of medication lines in the prescription notes. */
function rxLineCount(notes?: string | null): number {
  if (!notes) return 0
  return notes
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean).length
}

export default function RecordsPage() {
  const qc = useQueryClient()

  const [doctorFilter, setDoctorFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)

  const [viewing, setViewing] = useState<MedicalRecord | null>(null)
  const [editing, setEditing] = useState<MedicalRecord | null>(null)
  const [confirmDel, setConfirmDel] = useState<MedicalRecord | null>(null)

  const params: RecordSearchParams = useMemo(() => {
    const p: RecordSearchParams = {
      skip: (page - 1) * PAGE_SIZE,
      limit: PAGE_SIZE,
    }
    if (doctorFilter !== 'all') p.doctor_id = Number(doctorFilter)
    if (search.trim()) p.q = search.trim()
    if (fromDate) p.from = fromDate
    if (toDate) p.to = toDate
    return p
  }, [doctorFilter, search, fromDate, toDate, page])

  // Filter-only params (no pagination) for the count endpoint.
  const countParams = useMemo(() => {
    const { skip: _s, limit: _l, ...rest } = params
    void _s
    void _l
    return rest
  }, [params])

  const listQ = useQuery({
    queryKey: qk.records.list(params as Record<string, unknown>),
    queryFn: () => recordsAPI.list(params),
  })

  const countQ = useQuery({
    queryKey: qk.records.count(countParams as Record<string, unknown>),
    queryFn: () => recordsAPI.count(countParams),
  })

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

  const updateRecord = useMutation({
    mutationFn: ({ id, data }: { id: number; data: RecordCreate }) =>
      recordsAPI.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.records.all })
      setEditing(null)
      toast.success('Đã cập nhật hồ sơ.')
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Cập nhật thất bại.')),
  })

  const deleteRecord = useMutation({
    mutationFn: (id: number) => recordsAPI.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.records.all })
      setConfirmDel(null)
      toast.success('Đã xoá hồ sơ.')
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Xoá thất bại.')),
  })

  const records = listQ.data ?? []
  const total = countQ.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const resetFilters = () => {
    setDoctorFilter('all')
    setSearch('')
    setFromDate('')
    setToDate('')
    setPage(1)
  }

  return (
    <main className="p-6 space-y-5 max-w-[1300px] mx-auto">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex justify-between items-center flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold">Hồ sơ y tế (EHR)</h2>
          <p className="text-sm text-slate-500">
            Tổng cộng {new Intl.NumberFormat('vi-VN').format(total)} hồ sơ
          </p>
        </div>
      </div>

      {/* ── Filter bar ──────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-2">
        <select
          value={doctorFilter}
          onChange={(e) => {
            setDoctorFilter(e.target.value)
            setPage(1)
          }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
        >
          <option value="all">Tất cả bác sĩ</option>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              BS. {d.last_name} {d.first_name}
            </option>
          ))}
        </select>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Tìm theo chẩn đoán, triệu chứng, kế hoạch điều trị…"
            className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-blue-500"
          />
        </div>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => {
            setFromDate(e.target.value)
            setPage(1)
          }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
          aria-label="Từ ngày"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => {
            setToDate(e.target.value)
            setPage(1)
          }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
          aria-label="Đến ngày"
        />
        {(doctorFilter !== 'all' || search || fromDate || toDate) && (
          <button
            onClick={resetFilters}
            className="text-sm text-slate-500 hover:text-slate-900"
          >
            Xoá bộ lọc
          </button>
        )}
      </div>

      {/* ── Table ───────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {listQ.isPending ? (
          <div className="p-10 flex items-center justify-center"><LoadingSpinner /></div>
        ) : records.length === 0 ? (
          <div className="p-10 text-center text-slate-500">
            Không có hồ sơ phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="text-left px-5 py-3">Ngày khám</th>
                  <th className="text-left">Bệnh nhân</th>
                  <th className="text-left">Bác sĩ</th>
                  <th className="text-left">Chẩn đoán</th>
                  <th className="text-left">Đơn thuốc</th>
                  <th></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono text-xs">{fmtDate(r.visit_date)}</td>
                    <td className="font-medium">
                      {patientById.get(r.patient_id) ?? `BN #${r.patient_id}`}
                    </td>
                    <td className="text-slate-600">
                      {doctorById.get(r.doctor_id) ?? `BS #${r.doctor_id}`}
                    </td>
                    <td className="max-w-[280px] truncate" title={r.diagnosis}>
                      {r.diagnosis || '—'}
                    </td>
                    <td className="text-slate-500">
                      {rxLineCount(r.prescription_notes) > 0
                        ? `${rxLineCount(r.prescription_notes)} dòng`
                        : '—'}
                    </td>
                    <td className="text-right pr-5 whitespace-nowrap">
                      <ActionBtn
                        title="Xem"
                        onClick={() => setViewing(r)}
                        hoverCls="hover:text-blue-600"
                      >
                        <Eye className="w-4 h-4" />
                      </ActionBtn>
                      <ActionBtn
                        title="Sửa"
                        onClick={() => setEditing(r)}
                        hoverCls="hover:text-amber-600"
                      >
                        <Pencil className="w-4 h-4" />
                      </ActionBtn>
                      <ActionBtn
                        title="Xoá"
                        onClick={() => setConfirmDel(r)}
                        hoverCls="hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </ActionBtn>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-200 flex justify-between items-center text-sm">
            <div className="text-slate-500">
              Trang {page} / {totalPages} ·{' '}
              {new Intl.NumberFormat('vi-VN').format(total)} hồ sơ
            </div>
            <div className="flex gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-2 py-1 rounded hover:bg-slate-100 disabled:opacity-40"
                aria-label="Trang trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="px-2 py-1 rounded hover:bg-slate-100 disabled:opacity-40"
                aria-label="Trang sau"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── View modal (read-only) ─────────────────────────────────────── */}
      <Modal
        open={viewing !== null}
        onClose={() => setViewing(null)}
        title="Chi tiết hồ sơ khám"
        subtitle={
          viewing ? patientById.get(viewing.patient_id) ?? `BN #${viewing.patient_id}` : ''
        }
        size="lg"
      >
        {viewing && (
          <ViewRecord
            record={viewing}
            patientName={patientById.get(viewing.patient_id) ?? `BN #${viewing.patient_id}`}
            doctorName={doctorById.get(viewing.doctor_id) ?? `BS #${viewing.doctor_id}`}
            onClose={() => setViewing(null)}
          />
        )}
      </Modal>

      {/* ── Edit modal ─────────────────────────────────────────────────── */}
      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Chỉnh sửa hồ sơ"
        subtitle={
          editing ? patientById.get(editing.patient_id) ?? `BN #${editing.patient_id}` : ''
        }
        size="lg"
      >
        {editing && (
          <EditRecordForm
            record={editing}
            isSubmitting={updateRecord.isPending}
            onSubmit={(data) => updateRecord.mutate({ id: editing.id, data })}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      {/* ── Delete confirm ─────────────────────────────────────────────── */}
      <ConfirmDialog
        open={confirmDel !== null}
        onClose={() => setConfirmDel(null)}
        title="Xoá hồ sơ khám?"
        message={
          confirmDel ? (
            <>
              Xoá hồ sơ khám ngày <b>{fmtDate(confirmDel.visit_date)}</b> của{' '}
              <b>{patientById.get(confirmDel.patient_id) ?? `BN #${confirmDel.patient_id}`}</b>?
              Hồ sơ y tế chỉ nên xoá khi nhập sai dữ liệu.
            </>
          ) : ''
        }
        confirmText="Xoá hồ sơ"
        variant="danger"
        loading={deleteRecord.isPending}
        onConfirm={() => confirmDel && deleteRecord.mutate(confirmDel.id)}
      />
    </main>
  )
}

// ── Subcomponents ─────────────────────────────────────────────────────────────

function ActionBtn({
  title,
  onClick,
  children,
  hoverCls,
}: {
  title: string
  onClick: () => void
  children: React.ReactNode
  hoverCls: string
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={cn(
        'inline-flex items-center justify-center w-8 h-8 rounded text-slate-500 transition-colors',
        hoverCls,
      )}
    >
      {children}
    </button>
  )
}

// Parse a single prescription-notes line of the format produced by the
// consultation page (e.g. "1. Paracetamol 500mg — 1 viên × 3 lần/ngày × 5 ngày").
// Falls back to using the whole line as `name` when the regex doesn't match.
function parseRxLine(line: string): { name: string; instructions: string } {
  const stripped = line.replace(/^\s*\d+\.\s*/, '')
  const m = stripped.match(/^(.+?)\s*[—–-]\s*(.+)$/)
  if (m) return { name: m[1].trim(), instructions: m[2].trim() }
  return { name: stripped.trim(), instructions: '' }
}

function ViewRecord({
  record,
  patientName,
  doctorName,
  onClose,
}: {
  record: MedicalRecord
  patientName: string
  doctorName: string
  onClose: () => void
}) {
  const { data: clinic } = useClinicSettings()
  const rxLines = (record.prescription_notes ?? '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)

  // Both sheets print together as a single A5 job — the browser splits them onto
  // separate pages because each sheet carries `print-sheet` (page-break-after).
  const handlePrint = () => printWithSize('a5')

  const clinicProps = {
    name: clinic?.name ?? 'Phòng khám Kim Thanh',
    address: clinic?.address ?? '',
    phone: clinic?.hotline ?? '',
  }
  const rxItems = rxLines.map((line) => {
    const parsed = parseRxLine(line)
    return { name: parsed.name, qty: '—', instructions: parsed.instructions }
  })

  return (
    <>
      <div className="space-y-3 text-sm print:hidden">
        <div className="grid grid-cols-3 gap-3 pb-3 border-b border-slate-200">
          <div>
            <div className="text-xs text-slate-500">Bệnh nhân</div>
            <div className="font-semibold">{patientName}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Ngày khám</div>
            <div className="font-semibold font-mono text-xs">{fmtDate(record.visit_date)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Bác sĩ</div>
            <div className="font-semibold">{doctorName}</div>
          </div>
        </div>

        {record.chief_complaint && (
          <div>
            <div className="text-xs text-slate-500 mb-1">Triệu chứng / Lý do khám</div>
            <div className="whitespace-pre-wrap">{record.chief_complaint}</div>
          </div>
        )}

        <div>
          <div className="text-xs text-slate-500 mb-1">Chẩn đoán</div>
          <div className="font-semibold text-blue-700">{record.diagnosis || '—'}</div>
        </div>

        {record.treatment_plan && (
          <div>
            <div className="text-xs text-slate-500 mb-1">Kế hoạch điều trị</div>
            <div className="whitespace-pre-wrap">{record.treatment_plan}</div>
          </div>
        )}

        {rxLines.length > 0 && (
          <div>
            <div className="text-xs text-slate-500 mb-1">Đơn thuốc</div>
            <ul className="list-disc pl-5 space-y-1">
              {rxLines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
        )}

        {record.notes && (
          <div>
            <div className="text-xs text-slate-500 mb-1">Ghi chú nội bộ</div>
            <div className="whitespace-pre-wrap text-slate-600">{record.notes}</div>
          </div>
        )}

        <div className="text-xs text-slate-400 pt-3 border-t border-slate-100">
          Tạo lúc: {fmtDateTime(record.created_at)}
          {record.updated_at && ` · Sửa lần cuối: ${fmtDateTime(record.updated_at)}`}
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-6 print:hidden">
        <button
          type="button"
          onClick={handlePrint}
          className="px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-lg flex items-center gap-1"
        >
          <Printer className="w-4 h-4" />
          {rxItems.length > 0 ? 'In phiếu khám & đơn thuốc' : 'In phiếu khám'}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
        >
          Đóng
        </button>
      </div>

      {/* Print-only sheets — single A5 job renders both record + Rx, browser splits
        * them onto separate pages via `.print-sheet { page-break-after: always }`. */}
      <div className="hidden print:block">
        <MedicalRecordSheet
          clinic={{ ...clinicProps, email: undefined }}
          record={{
            id: `MR-${record.id}`,
            date: fmtDate(record.visit_date),
            chiefComplaint: record.chief_complaint ?? undefined,
            diagnosis: record.diagnosis,
            treatmentPlan: record.treatment_plan ?? undefined,
            notes: record.notes ?? undefined,
          }}
          patient={{ name: patientName }}
          doctor={{ name: doctorName }}
        />
        {rxItems.length > 0 && (
          <PrescriptionSheet
            clinic={clinicProps}
            rx={{
              id: `RX-${record.id}`,
              date: fmtDate(record.visit_date),
              items: rxItems,
            }}
            patient={{ name: patientName }}
            diagnosis={record.diagnosis}
            doctor={{ name: doctorName }}
          />
        )}
      </div>
    </>
  )
}

interface EditFormState {
  visit_date: string
  diagnosis: string
  chief_complaint: string
  treatment_plan: string
  prescription_notes: string
  notes: string
}

function EditRecordForm({
  record,
  isSubmitting,
  onSubmit,
  onCancel,
}: {
  record: MedicalRecord
  isSubmitting: boolean
  onSubmit: (data: RecordCreate) => void
  onCancel: () => void
}) {
  const [form, setForm] = useState<EditFormState>(() => ({
    visit_date: record.visit_date.split('T')[0] ?? record.visit_date,
    diagnosis: record.diagnosis ?? '',
    chief_complaint: record.chief_complaint ?? '',
    treatment_plan: record.treatment_plan ?? '',
    prescription_notes: record.prescription_notes ?? '',
    notes: record.notes ?? '',
  }))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.diagnosis.trim()) {
      toast.error('Chẩn đoán là bắt buộc.')
      return
    }
    onSubmit({
      patient_id: record.patient_id,
      doctor_id: record.doctor_id,
      visit_date: form.visit_date,
      diagnosis: form.diagnosis.trim(),
      chief_complaint: form.chief_complaint || undefined,
      treatment_plan: form.treatment_plan || undefined,
      prescription_notes: form.prescription_notes || undefined,
      notes: form.notes || undefined,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
        ⚠️ Mọi thay đổi hồ sơ y tế đều được ghi vào audit log.
      </div>

      <div>
        <label className="text-sm font-medium">Ngày khám *</label>
        <input
          type="date"
          value={form.visit_date}
          onChange={(e) => setForm((f) => ({ ...f, visit_date: e.target.value }))}
          required
          className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="text-sm font-medium">Triệu chứng / Lý do khám</label>
        <textarea
          rows={2}
          value={form.chief_complaint}
          onChange={(e) => setForm((f) => ({ ...f, chief_complaint: e.target.value }))}
          className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="text-sm font-medium">Chẩn đoán (ICD-10) *</label>
        <input
          value={form.diagnosis}
          onChange={(e) => setForm((f) => ({ ...f, diagnosis: e.target.value }))}
          required
          placeholder="VD: J06.9 — Nhiễm khuẩn đường hô hấp trên"
          className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="text-sm font-medium">Kế hoạch điều trị</label>
        <textarea
          rows={2}
          value={form.treatment_plan}
          onChange={(e) => setForm((f) => ({ ...f, treatment_plan: e.target.value }))}
          className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="text-sm font-medium">Đơn thuốc</label>
        <textarea
          rows={3}
          value={form.prescription_notes}
          onChange={(e) => setForm((f) => ({ ...f, prescription_notes: e.target.value }))}
          placeholder="Mỗi dòng 1 thuốc, VD:&#10;Paracetamol 500mg — 1 viên × 3 lần/ngày × 5 ngày"
          className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono"
        />
      </div>

      <div>
        <label className="text-sm font-medium">Ghi chú nội bộ</label>
        <textarea
          rows={2}
          value={form.notes}
          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
          className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-lg"
        >
          Huỷ
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="px-4 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-60"
        >
          {isSubmitting ? 'Đang lưu…' : 'Cập nhật'}
        </button>
      </div>
    </form>
  )
}
