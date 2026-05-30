'use client'

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import {
  AlertTriangle,
  ArrowLeft,
  CalendarPlus,
  Download,
  FileText,
  Loader2,
  Pencil,
  Receipt,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import * as Tabs from '@radix-ui/react-tabs'

import { Modal, ConfirmDialog } from '@/components/ui/modal'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import PatientForm from '@/components/forms/PatientForm'
import { PatientTimeline } from '@/components/patients/PatientTimeline'

import { patientsAPI, recordsAPI, type PatientDocument } from '@/lib/api'
import { qk } from '@/lib/query-keys'
import { ROUTES } from '@/lib/constants'
import { getApiErrorMessage } from '@/lib/api-error'
import { cn } from '@/lib/utils'
import type { Appointment, Bill, MedicalRecord, Patient, PatientUpdate } from '@/types/api'

function fmtDate(d?: string | null): string {
  if (!d) return '—'
  const date = new Date(d)
  if (Number.isNaN(date.getTime())) return '—'
  return format(date, 'dd/MM/yyyy')
}

function fmtDateTime(d?: string | null): string {
  if (!d) return '—'
  const date = new Date(d)
  if (Number.isNaN(date.getTime())) return '—'
  return format(date, 'dd/MM/yyyy HH:mm')
}

function fmtVND(n?: number | null): string {
  if (typeof n !== 'number') return '—'
  return new Intl.NumberFormat('vi-VN').format(n) + ' ₫'
}

function calcAge(dob?: string | null): number | null {
  if (!dob) return null
  const d = new Date(dob)
  if (Number.isNaN(d.getTime())) return null
  return Math.floor((Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000))
}

function genderLabel(g?: string | null): string {
  if (g === 'male') return 'Nam'
  if (g === 'female') return 'Nữ'
  return g ? 'Khác' : '—'
}

function initialsFor(p: Patient): string {
  const a = (p.last_name || '').trim().charAt(0)
  const b = (p.first_name || '').trim().charAt(0)
  return (a + b).toUpperCase() || '?'
}

function statusLabel(s?: string | null): string {
  switch (s) {
    case 'scheduled': return 'Đã đặt'
    case 'confirmed': return 'Đã xác nhận'
    case 'in_progress': return 'Đang khám'
    case 'completed': return 'Hoàn tất'
    case 'cancelled': return 'Đã huỷ'
    case 'no_show': return 'Vắng'
    default: return s ?? '—'
  }
}

function statusBadgeCls(s?: string | null): string {
  switch (s) {
    case 'completed': return 'bg-emerald-100 text-emerald-700'
    case 'in_progress': return 'bg-amber-100 text-amber-700'
    case 'cancelled': return 'bg-rose-100 text-rose-700'
    case 'no_show': return 'bg-rose-100 text-rose-700'
    case 'confirmed': return 'bg-violet-100 text-violet-700'
    default: return 'bg-slate-100 text-slate-700'
  }
}

function payStatusLabel(s?: string | null): string {
  switch (s) {
    case 'paid': return 'Đã thanh toán'
    case 'partial': return 'Thanh toán một phần'
    case 'pending': return 'Chưa thanh toán'
    case 'overdue': return 'Quá hạn'
    case 'cancelled': return 'Đã huỷ'
    default: return s ?? '—'
  }
}

function payStatusCls(s?: string | null): string {
  switch (s) {
    case 'paid': return 'bg-emerald-100 text-emerald-700'
    case 'partial': return 'bg-amber-100 text-amber-700'
    case 'overdue': return 'bg-rose-100 text-rose-700'
    default: return 'bg-slate-100 text-slate-700'
  }
}

export default function PatientDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const qc = useQueryClient()
  const patientId = params?.id

  const [editOpen, setEditOpen] = useState(false)

  // ── Queries ────────────────────────────────────────────────────────────────
  const patientQ = useQuery({
    queryKey: patientId ? qk.patients.detail(patientId) : ['__disabled__'],
    queryFn: () => patientsAPI.getById(patientId!),
    enabled: !!patientId,
  })
  const apptsQ = useQuery({
    queryKey: patientId ? qk.patients.appointments(patientId) : ['__disabled__'],
    queryFn: () => patientsAPI.getAppointments(patientId!),
    enabled: !!patientId,
  })
  const billsQ = useQuery({
    queryKey: patientId ? qk.patients.bills(patientId) : ['__disabled__'],
    queryFn: () => patientsAPI.getBills(patientId!),
    enabled: !!patientId,
  })
  const recordsQ = useQuery({
    queryKey: patientId ? qk.records.byPatient(patientId) : ['__disabled__'],
    queryFn: () => recordsAPI.getByPatientId(String(patientId)),
    enabled: !!patientId,
  })
  const docsQ = useQuery({
    queryKey: patientId ? qk.patients.documents(patientId) : ['__disabled__'],
    queryFn: () => patientsAPI.listDocuments(patientId!),
    enabled: !!patientId,
  })

  const updatePatient = useMutation({
    mutationFn: (data: PatientUpdate) => patientsAPI.update(patientId!, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.patients.all })
      setEditOpen(false)
      toast.success('Đã cập nhật hồ sơ.')
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Cập nhật thất bại.')),
  })

  // ── Loading / error guards ─────────────────────────────────────────────────
  if (patientQ.isLoading) {
    return (
      <main className="p-6 flex items-center justify-center min-h-[40vh]">
        <LoadingSpinner />
      </main>
    )
  }
  if (patientQ.isError || !patientQ.data) {
    return (
      <main className="p-6 max-w-3xl mx-auto">
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-6 rounded-2xl">
          <h2 className="font-bold mb-1">Không tìm thấy bệnh nhân</h2>
          <p className="text-sm">{getApiErrorMessage(patientQ.error, 'Lỗi tải hồ sơ.')}</p>
          <Link href={ROUTES.PATIENTS} className="text-blue-600 text-sm font-semibold mt-3 inline-block">
            ← Quay lại danh sách
          </Link>
        </div>
      </main>
    )
  }

  const patient = patientQ.data
  const age = calcAge(patient.date_of_birth)
  const fullName = `${patient.last_name} ${patient.first_name}`.trim()

  return (
    <main className="p-6 space-y-5 max-w-[1200px] mx-auto">
      <Link
        href={ROUTES.PATIENTS}
        className="text-sm text-slate-500 hover:text-slate-900 flex items-center gap-1 w-fit"
      >
        <ArrowLeft className="w-4 h-4" />
        Bệnh nhân
      </Link>

      {/* ── Profile header ─────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="flex items-start gap-5 flex-wrap">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center text-2xl font-bold flex-shrink-0">
            {initialsFor(patient)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-2xl font-bold">{fullName}</h2>
              <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2 py-1 rounded">
                {patient.patient_id}
              </span>
            </div>
            <div className="text-sm text-slate-500 mt-1">
              {genderLabel(patient.gender)}
              {age !== null && ` · ${age} tuổi`}
              {patient.date_of_birth && ` · Sinh ${fmtDate(patient.date_of_birth)}`}
              {patient.blood_group && ` · ${patient.blood_group}`}
            </div>
            <div className="mt-3 flex gap-2 flex-wrap">
              <button
                onClick={() => setEditOpen(true)}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold flex items-center gap-1.5"
              >
                <Pencil className="w-3.5 h-3.5" />
                Sửa
              </button>
              <button
                onClick={() => router.push(`${ROUTES.APPOINTMENTS}?patient_id=${patient.id}&new=1`)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm font-semibold flex items-center gap-1.5"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                Tạo lịch hẹn
              </button>
              <button
                onClick={() => router.push(`${ROUTES.BILLING}?patient_id=${patient.id}&new=1`)}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm font-semibold flex items-center gap-1.5"
              >
                <Receipt className="w-3.5 h-3.5" />
                Tạo hoá đơn
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 text-sm">
          <ContactCell label="SĐT" value={patient.phone} />
          <ContactCell label="Email" value={patient.email} />
          <ContactCell
            label="BHYT"
            value={
              patient.insurance_number
                ? `${patient.insurance_provider ? patient.insurance_provider + ' · ' : ''}${patient.insurance_number}`
                : null
            }
          />
          <ContactCell
            label="Liên hệ khẩn cấp"
            value={
              patient.emergency_contact_name
                ? `${patient.emergency_contact_name}${patient.emergency_contact_phone ? ' · ' + patient.emergency_contact_phone : ''}`
                : null
            }
          />
          <div className="col-span-2 md:col-span-4">
            <div className="text-xs text-slate-500">Địa chỉ</div>
            <div className="font-semibold">{patient.address || '—'}</div>
          </div>
        </div>
      </div>

      {/* ── Allergy banner ─────────────────────────────────────────────────── */}
      {(patient.allergies || patient.medical_history) && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-800 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 mt-0.5 flex-shrink-0" />
          <div>
            {patient.allergies && (
              <div>
                <b>Cảnh báo dị ứng:</b> {patient.allergies}
              </div>
            )}
            {patient.medical_history && (
              <div className="mt-1">
                <b>Tiền sử:</b> {patient.medical_history}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Tabs ───────────────────────────────────────────────────────────── */}
      <Tabs.Root defaultValue="timeline" className="bg-white rounded-2xl border border-slate-200">
        <Tabs.List className="flex gap-1 px-3 pt-3 border-b border-slate-200 overflow-x-auto">
          <TabTrigger value="timeline">Timeline</TabTrigger>
          <TabTrigger value="appointments">Lịch hẹn</TabTrigger>
          <TabTrigger value="records">Hồ sơ y tế</TabTrigger>
          <TabTrigger value="bills">Hoá đơn</TabTrigger>
          <TabTrigger value="documents">Tài liệu</TabTrigger>
        </Tabs.List>

        <div className="p-5">
          <Tabs.Content value="timeline">
            <PatientTimeline
              appointments={apptsQ.data ?? []}
              records={recordsQ.data ?? []}
              bills={billsQ.data ?? []}
              isLoading={apptsQ.isLoading || recordsQ.isLoading || billsQ.isLoading}
            />
          </Tabs.Content>

          <Tabs.Content value="appointments">
            <AppointmentsTab data={apptsQ.data ?? []} isLoading={apptsQ.isLoading} />
          </Tabs.Content>

          <Tabs.Content value="records">
            <RecordsTab data={recordsQ.data ?? []} isLoading={recordsQ.isLoading} />
          </Tabs.Content>

          <Tabs.Content value="bills">
            <BillsTab data={billsQ.data ?? []} isLoading={billsQ.isLoading} />
          </Tabs.Content>

          <Tabs.Content value="documents">
            <DocumentsTab
              patientId={String(patient.id)}
              data={docsQ.data ?? []}
              isLoading={docsQ.isLoading}
            />
          </Tabs.Content>
        </div>
      </Tabs.Root>

      {/* ── Edit modal ─────────────────────────────────────────────────────── */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Sửa hồ sơ bệnh nhân" size="lg">
        <PatientForm
          patient={patient}
          onPatientAdded={async (data) => {
            await updatePatient.mutateAsync(data as PatientUpdate)
          }}
          onCancel={() => setEditOpen(false)}
        />
      </Modal>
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

function ContactCell({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="font-semibold">{value || '—'}</div>
    </div>
  )
}

function AppointmentsTab({ data, isLoading }: { data: Appointment[]; isLoading: boolean }) {
  if (isLoading) return <div className="text-sm text-slate-500">Đang tải lịch hẹn…</div>
  if (data.length === 0) return <div className="text-sm text-slate-500">Chưa có lịch hẹn nào.</div>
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
          {data.map((a) => (
            <tr key={a.id} className="hover:bg-slate-50">
              <td className="px-3 py-3 font-mono">{fmtDateTime(a.scheduled_datetime)}</td>
              <td className="py-3 truncate max-w-[300px]">{a.reason || '—'}</td>
              <td className="py-3">
                <span className={cn('inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold', statusBadgeCls(a.status))}>
                  {statusLabel(a.status)}
                </span>
              </td>
              <td className="py-3 font-mono">{a.queue_number || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function RecordsTab({ data, isLoading }: { data: MedicalRecord[]; isLoading: boolean }) {
  if (isLoading) return <div className="text-sm text-slate-500">Đang tải hồ sơ y tế…</div>
  if (data.length === 0) return <div className="text-sm text-slate-500">Chưa có hồ sơ khám.</div>
  return (
    <div className="grid md:grid-cols-2 gap-3">
      {data.map((r) => (
        <div key={r.id} className="border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition-colors">
          <div className="text-xs text-slate-500">{fmtDate(r.visit_date)}</div>
          <div className="font-semibold mt-1">{r.diagnosis || '—'}</div>
          {r.chief_complaint && (
            <div className="text-sm text-slate-600 mt-1 line-clamp-2">{r.chief_complaint}</div>
          )}
          {r.treatment_plan && (
            <div className="text-xs text-slate-500 mt-2 line-clamp-2">
              <b>Kế hoạch:</b> {r.treatment_plan}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function BillsTab({ data, isLoading }: { data: Bill[]; isLoading: boolean }) {
  if (isLoading) return <div className="text-sm text-slate-500">Đang tải hoá đơn…</div>
  if (data.length === 0) return <div className="text-sm text-slate-500">Chưa có hoá đơn.</div>
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
          <tr>
            <th className="text-left px-3 py-2">Mã HĐ</th>
            <th className="text-left py-2">Ngày</th>
            <th className="text-right py-2">Tổng</th>
            <th className="text-right py-2">Đã trả</th>
            <th className="text-left py-2">Trạng thái</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {data.map((b) => (
            <tr key={b.id} className="hover:bg-slate-50">
              <td className="px-3 py-3 font-mono">{b.bill_id}</td>
              <td className="py-3">{fmtDate(b.bill_date)}</td>
              <td className="py-3 text-right font-semibold">{fmtVND(b.total_amount)}</td>
              <td className="py-3 text-right">{fmtVND(b.paid_amount)}</td>
              <td className="py-3">
                <span className={cn('inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold', payStatusCls(b.payment_status))}>
                  {payStatusLabel(b.payment_status)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DocumentsTab({
  patientId,
  data,
  isLoading,
}: {
  patientId: string
  data: PatientDocument[]
  isLoading: boolean
}) {
  const qc = useQueryClient()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [confirmDel, setConfirmDel] = useState<PatientDocument | null>(null)

  const handleUpload = async (file: File) => {
    setUploading(true)
    try {
      await patientsAPI.uploadDocument(patientId, file)
      qc.invalidateQueries({ queryKey: qk.patients.documents(patientId) })
      toast.success(`Đã tải lên ${file.name}`)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Tải lên thất bại.'))
    } finally {
      setUploading(false)
    }
  }

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    // Upload sequentially so toast errors line up with files.
    for (const f of Array.from(files)) await handleUpload(f)
  }

  const deleteDoc = useMutation({
    mutationFn: (docId: number) => patientsAPI.deleteDocument(patientId, docId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.patients.documents(patientId) })
      setConfirmDel(null)
      toast.success('Đã xoá tài liệu.')
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Xoá thất bại.')),
  })

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          handleFiles(e.dataTransfer.files)
        }}
        className={cn(
          'border-2 border-dashed rounded-xl p-10 text-center text-slate-500 transition-colors',
          dragOver ? 'border-blue-500 bg-blue-50' : 'border-slate-300',
        )}
      >
        {uploading ? (
          <div className="flex items-center justify-center gap-2 text-slate-600">
            <Loader2 className="w-5 h-5 animate-spin" />
            Đang tải lên…
          </div>
        ) : (
          <>
            <UploadCloud className="w-10 h-10 mx-auto mb-2 text-slate-400" />
            Kéo file vào đây hoặc{' '}
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="text-blue-600 font-semibold hover:underline"
            >
              chọn từ máy
            </button>
            <div className="text-xs text-slate-400 mt-2">PDF, JPG, JPEG, PNG · tối đa 10 MB</div>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {isLoading ? (
        <div className="text-sm text-slate-500">Đang tải danh sách tài liệu…</div>
      ) : data.length === 0 ? (
        <div className="text-sm text-slate-500">Chưa có tài liệu nào.</div>
      ) : (
        <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
          {data.map((doc) => (
            <li key={doc.id} className="flex items-center gap-3 p-3 hover:bg-slate-50">
              <FileText className="w-5 h-5 text-slate-400 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate">{doc.original_filename}</div>
                <div className="text-xs text-slate-500">
                  {fmtDateTime(doc.uploaded_at)}
                  {doc.file_size != null && ` · ${(doc.file_size / 1024).toFixed(0)} KB`}
                </div>
              </div>
              <button
                onClick={() =>
                  patientsAPI
                    .downloadDocument(patientId, doc.id, doc.original_filename)
                    .catch((err) => toast.error(getApiErrorMessage(err, 'Tải xuống thất bại.')))
                }
                className="p-2 text-slate-400 hover:text-blue-600"
                aria-label="Tải xuống"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                onClick={() => setConfirmDel(doc)}
                className="p-2 text-slate-400 hover:text-rose-600"
                aria-label="Xoá"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={confirmDel !== null}
        onClose={() => setConfirmDel(null)}
        title="Xoá tài liệu?"
        message={
          confirmDel ? (
            <>
              Xoá <b>{confirmDel.original_filename}</b>? Hành động không thể hoàn tác.
            </>
          ) : ''
        }
        confirmText="Xoá"
        variant="danger"
        loading={deleteDoc.isPending}
        onConfirm={() => confirmDel && deleteDoc.mutate(confirmDel.id)}
      />
    </div>
  )
}
