'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { ArrowLeft, Download, Loader2, Mail, Printer } from 'lucide-react'

import { Modal } from '@/components/ui/modal'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import {
  billingAPI,
  patientsAPI,
  appointmentsAPI,
  type BillVietQR,
  type BillPaymentStatus,
} from '@/lib/api'
import { useBill } from '@/hooks/use-bills'
import { useClinicSettings } from '@/hooks/use-settings'
import { qk } from '@/lib/query-keys'
import { getApiErrorMessage } from '@/lib/api-error'
import { ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { printWithSize } from '@/lib/print'
import InvoiceSheet from '@/components/print/InvoiceSheet'
import { Can } from '@/components/auth/Can'
import { PERMISSIONS } from '@/lib/permissions'
import type { Payment, PaymentCreate } from '@/types'

const STATUS_BADGE_CLS: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-700',
  partial: 'bg-blue-100 text-blue-700',
  paid: 'bg-emerald-100 text-emerald-700',
  cancelled: 'bg-slate-100 text-slate-500',
}

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  cash: 'Tiền mặt',
  card: 'Thẻ',
  bank_transfer: 'Chuyển khoản',
  insurance: 'Bảo hiểm',
  check: 'Séc',
}

const PAYMENT_METHODS = [
  { value: 'cash', label: 'Tiền mặt' },
  { value: 'card', label: 'Thẻ' },
  { value: 'bank_transfer', label: 'Chuyển khoản' },
  { value: 'insurance', label: 'Bảo hiểm' },
  { value: 'check', label: 'Séc' },
]

function fmtVND(n: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(n)) + ' ₫'
}

export default function BillDetailPage() {
  const params = useParams<{ id: string }>()
  const billId = params?.id
  const qc = useQueryClient()
  const [payOpen, setPayOpen] = useState(false)
  const { data: clinic } = useClinicSettings()

  // ── Queries ──────────────────────────────────────────────────────────────
  const billQ = useBill(billId)
  const bill = billQ.data

  const paymentsQ = useQuery({
    queryKey: billId ? qk.bills.payments(billId) : ['__disabled__'],
    queryFn: () => billingAPI.getPayments(billId!),
    enabled: !!billId,
  })

  const patientQ = useQuery({
    queryKey: bill?.patient_id ? qk.patients.detail(bill.patient_id) : ['__disabled__'],
    queryFn: () => patientsAPI.getById(bill!.patient_id),
    enabled: !!bill?.patient_id,
  })

  const appointmentQ = useQuery({
    queryKey: bill?.appointment_id ? qk.appointments.detail(bill.appointment_id) : ['__disabled__'],
    queryFn: () => appointmentsAPI.getById(bill!.appointment_id!),
    enabled: !!bill?.appointment_id,
  })

  // VietQR + polling — only enable if there is outstanding amount.
  const outstanding = bill ? Math.max(0, (bill.total_amount ?? 0) - (bill.paid_amount ?? 0)) : 0
  const pollEnabled = !!billId && outstanding > 0 && bill?.payment_status !== 'cancelled'

  const vietQrQ = useQuery({
    queryKey: billId ? qk.bills.vietqr(billId) : ['__disabled__'],
    queryFn: () => billingAPI.getVietQR(billId!),
    enabled: pollEnabled,
  })

  const statusQ = useQuery({
    queryKey: billId ? qk.bills.paymentStatus(billId) : ['__disabled__'],
    queryFn: () => billingAPI.getPaymentStatus(billId!),
    enabled: pollEnabled,
    refetchInterval: pollEnabled ? 5000 : false,
  })

  // When polling detects the bill is no longer outstanding, refresh detail + payments
  // so the UI swaps automatically without a manual reload.
  const polledStatus: BillPaymentStatus | undefined = statusQ.data
  useMemo(() => {
    if (!polledStatus || !bill) return
    if (polledStatus.payment_status !== bill.payment_status || polledStatus.paid_amount !== bill.paid_amount) {
      qc.invalidateQueries({ queryKey: qk.bills.detail(billId!) })
      qc.invalidateQueries({ queryKey: qk.bills.payments(billId!) })
      qc.invalidateQueries({ queryKey: qk.bills.stats })
    }
  }, [polledStatus, bill, billId, qc])

  const emailMutation = useMutation({
    mutationFn: () => billingAPI.emailBill(billId!),
    onSuccess: (res) => {
      if (res.sent) toast.success(`Đã gửi email tới ${res.target_email}.`)
      else toast.error(res.reason ?? 'Chưa thể gửi email.')
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Gửi email thất bại.')),
  })

  // ── Guards ───────────────────────────────────────────────────────────────
  if (billQ.isLoading) {
    return (
      <main className="p-6 flex items-center justify-center min-h-[40vh]">
        <LoadingSpinner />
      </main>
    )
  }
  if (billQ.isError || !bill) {
    return (
      <main className="p-6 max-w-3xl mx-auto">
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-6 rounded-2xl">
          <h2 className="font-bold mb-1">Không tìm thấy hoá đơn</h2>
          <p className="text-sm">{getApiErrorMessage(billQ.error, 'Lỗi tải hoá đơn.')}</p>
          <Link href={ROUTES.BILLING} className="text-blue-600 text-sm font-semibold mt-3 inline-block">
            ← Quay lại danh sách
          </Link>
        </div>
      </main>
    )
  }

  const patient = patientQ.data
  const appointment = appointmentQ.data
  const subtotal = bill.subtotal ?? 0
  const tax = bill.tax_amount ?? 0
  const discount = bill.discount_amount ?? 0
  const total = bill.total_amount ?? 0
  const paid = bill.paid_amount ?? 0

  // ── Print props ────────────────────────────────────────────────────────────
  // Build InvoiceSheet props from existing bill + payments data. The page-level
  // `@media print` rules used previously have been replaced by the global
  // `print.css` + a hidden `<InvoiceSheet>` revealed only during print.
  const lastPayment = paymentsQ.data?.[0]
  const printInvoiceProps = {
    clinic: {
      name: clinic?.name ?? 'Phòng khám Kim Thanh',
      address: clinic?.address ?? '',
      phone: clinic?.hotline ?? '',
    },
    invoice: {
      id: bill.bill_id,
      date: format(new Date(bill.bill_date), 'dd/MM/yyyy'),
      items: (bill.bill_items ?? []).map((it) => ({
        name: it.item_name,
        unit_price: it.unit_price,
        qty: it.quantity,
        amount: it.total_price ?? it.unit_price * it.quantity,
      })),
      subtotal,
      tax,
      discount,
      total,
      method: lastPayment ? PAYMENT_METHOD_LABEL[lastPayment.payment_method] ?? lastPayment.payment_method : '—',
      cashier: undefined,
    },
    patient: {
      name: patient ? `${patient.last_name} ${patient.first_name}` : '—',
      phone: patient?.phone ?? undefined,
      address: patient?.address ?? undefined,
    },
  }

  return (
    <>
      <main className="p-6 space-y-5 max-w-[1200px] mx-auto print:p-0">
        <Link
          href={ROUTES.BILLING}
          className="text-sm text-slate-500 hover:text-slate-900 flex items-center gap-1 w-fit no-print"
        >
          <ArrowLeft className="w-4 h-4" />
          Hoá đơn
        </Link>

        {/* ── Header ────────────────────────────────────────────────────── */}
        <div className="flex justify-between items-center flex-wrap gap-3 print:hidden">
          <div>
            <h2 className="text-xl font-bold font-mono">{bill.bill_id}</h2>
            <div className="mt-1 flex gap-2 items-center flex-wrap">
              <span
                className={cn(
                  'inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold',
                  STATUS_BADGE_CLS[bill.payment_status] ?? 'bg-slate-100 text-slate-700',
                )}
              >
                {bill.payment_status.toUpperCase()}
              </span>
              {outstanding > 0 ? (
                <span className="text-sm text-slate-500">
                  Còn nợ: <b className="text-rose-600">{fmtVND(outstanding)}</b>
                </span>
              ) : (
                <span className="text-sm text-emerald-600 font-medium">Đã thanh toán đủ</span>
              )}
            </div>
          </div>
          <div className="flex gap-2 no-print">
            <button
              onClick={() => printWithSize('a5')}
              className="px-3 py-2 bg-white border border-slate-300 hover:border-slate-400 rounded-lg text-sm font-semibold flex items-center gap-1"
            >
              <Printer className="w-4 h-4" />
              In
            </button>
            <button
              onClick={() => printWithSize('a5')}
              title="In ra PDF qua hộp thoại in"
              className="px-3 py-2 bg-white border border-slate-300 hover:border-slate-400 rounded-lg text-sm font-semibold flex items-center gap-1"
            >
              <Download className="w-4 h-4" />
              PDF
            </button>
            <button
              onClick={() => emailMutation.mutate()}
              disabled={emailMutation.isPending}
              className="px-3 py-2 bg-white border border-slate-300 hover:border-slate-400 rounded-lg text-sm font-semibold flex items-center gap-1 disabled:opacity-60"
            >
              {emailMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
              Email
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-5 print:hidden">
          {/* ── Main column ────────────────────────────────────────────── */}
          <div className="lg:col-span-2 space-y-5">
            {/* Patient + appointment info */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-xs text-slate-500">Bệnh nhân</div>
                  <div className="font-semibold">
                    {patient ? `${patient.last_name} ${patient.first_name}` : '—'}
                    {patient?.phone && <span className="text-slate-500 font-normal"> · {patient.phone}</span>}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Ngày lập</div>
                  <div className="font-semibold">{format(new Date(bill.bill_date), 'dd/MM/yyyy')}</div>
                </div>
                {appointment && (
                  <>
                    <div>
                      <div className="text-xs text-slate-500">Lịch hẹn</div>
                      <div className="font-semibold font-mono text-xs">{appointment.appointment_id}</div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Ngày khám</div>
                      <div className="font-semibold">
                        {format(new Date(appointment.scheduled_datetime), 'dd/MM/yyyy HH:mm')}
                      </div>
                    </div>
                  </>
                )}
                <div>
                  <div className="text-xs text-slate-500">Hạn thanh toán</div>
                  <div className="font-semibold">{format(new Date(bill.due_date), 'dd/MM/yyyy')}</div>
                </div>
              </div>
              {bill.notes && (
                <div className="mt-4 text-sm text-slate-600">
                  <div className="text-xs text-slate-500">Ghi chú</div>
                  <div>{bill.notes}</div>
                </div>
              )}
            </div>

            {/* Line items */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="text-left px-5 py-3">Hạng mục</th>
                    <th className="text-center">SL</th>
                    <th className="text-right">Đơn giá</th>
                    <th className="text-right pr-5">Thành tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bill.bill_items && bill.bill_items.length > 0 ? (
                    bill.bill_items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-5 py-3">
                          <div className="font-medium">{item.item_name}</div>
                          {item.description && (
                            <div className="text-xs text-slate-500">{item.description}</div>
                          )}
                        </td>
                        <td className="text-center">{item.quantity}</td>
                        <td className="text-right">{fmtVND(item.unit_price)}</td>
                        <td className="text-right pr-5 font-semibold">
                          {fmtVND(item.total_price ?? item.quantity * item.unit_price)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="p-5 text-center text-slate-500">
                        Không có hạng mục.
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot className="bg-slate-50 text-sm">
                  <tr>
                    <td colSpan={3} className="text-right px-5 py-2 text-slate-500">Tạm tính</td>
                    <td className="text-right pr-5">{fmtVND(subtotal)}</td>
                  </tr>
                  {tax > 0 && (
                    <tr>
                      <td colSpan={3} className="text-right px-5 py-2 text-slate-500">VAT</td>
                      <td className="text-right pr-5">+{fmtVND(tax)}</td>
                    </tr>
                  )}
                  {discount > 0 && (
                    <tr>
                      <td colSpan={3} className="text-right px-5 py-2 text-slate-500">Giảm giá</td>
                      <td className="text-right pr-5 text-rose-600">−{fmtVND(discount)}</td>
                    </tr>
                  )}
                  <tr className="border-t border-slate-200">
                    <td colSpan={3} className="text-right px-5 py-3 font-bold">TỔNG CỘNG</td>
                    <td className="text-right pr-5 font-extrabold text-blue-700 text-lg">
                      {fmtVND(total)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* ── Sidebar ────────────────────────────────────────────────── */}
          <aside className="space-y-5">
            {/* Payment history */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-bold">Thanh toán</h3>
                {outstanding > 0 && bill.payment_status !== 'cancelled' && (
                  <Can permission={PERMISSIONS.BILLING_COLLECT_PAYMENT}>
                    <button
                      onClick={() => setPayOpen(true)}
                      className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded font-semibold no-print"
                    >
                      + Thu
                    </button>
                  </Can>
                )}
              </div>
              {paymentsQ.isLoading ? (
                <div className="text-sm text-slate-500">Đang tải…</div>
              ) : (paymentsQ.data?.length ?? 0) === 0 ? (
                <div className="text-sm text-slate-500">Chưa có giao dịch nào.</div>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {paymentsQ.data!.map((p: Payment) => (
                    <li key={p.id} className="py-2.5 flex justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-medium">{fmtVND(p.amount)}</div>
                        <div className="text-xs text-slate-500">
                          {PAYMENT_METHOD_LABEL[p.payment_method] ?? p.payment_method} ·{' '}
                          {format(new Date(p.payment_date), 'dd/MM HH:mm')}
                        </div>
                        {p.notes && <div className="text-xs text-slate-400 truncate">{p.notes}</div>}
                      </div>
                      <span className="inline-flex items-center h-fit px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-700">
                        OK
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {outstanding > 0 && (
                <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                  Còn lại <b>{fmtVND(outstanding)}</b> chưa thu.
                </div>
              )}
            </div>

            {/* VietQR card */}
            {pollEnabled && (
              <VietQrCard
                vietqr={vietQrQ.data}
                isLoading={vietQrQ.isLoading}
              />
            )}
          </aside>
        </div>

        {/* Print-only invoice — revealed only inside `@media print` via Tailwind variant. */}
        <div className="hidden print:block">
          <InvoiceSheet {...printInvoiceProps} />
        </div>

        {/* ── Collect payment modal ────────────────────────────────────── */}
        <Modal
          open={payOpen}
          onClose={() => setPayOpen(false)}
          title={`Thu tiền · ${bill.bill_id}`}
          subtitle={`Còn nợ ${fmtVND(outstanding)}`}
        >
          <CollectPaymentForm
            billId={bill.id}
            outstanding={outstanding}
            onClose={() => setPayOpen(false)}
          />
        </Modal>
      </main>
    </>
  )
}

// ── Subcomponents ─────────────────────────────────────────────────────────────

function VietQrCard({
  vietqr,
  isLoading,
}: {
  vietqr?: BillVietQR
  isLoading: boolean
}) {
  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center">
        <h3 className="font-bold mb-2">VietQR — Thu nhanh</h3>
        <div className="py-8 flex items-center justify-center"><LoadingSpinner /></div>
      </div>
    )
  }
  if (!vietqr || !vietqr.vietqr_url) {
    return null
  }
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 text-center">
      <h3 className="font-bold mb-2">VietQR — Thu nhanh</h3>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={vietqr.vietqr_url}
        alt="VietQR mã thanh toán"
        width={180}
        height={220}
        className="mx-auto"
      />
      <div className="text-xs text-slate-500 mt-2">
        {vietqr.bank_id} · {vietqr.account_number}
        <br />
        {vietqr.account_name}
      </div>
      <div className="text-xs text-slate-500 mt-1">
        Nội dung: <span className="font-mono font-semibold">{vietqr.memo}</span>
      </div>
      <div className="text-xs flex items-center justify-center gap-1 text-emerald-600 mt-2">
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        Đang chờ thanh toán
      </div>
    </div>
  )
}

function CollectPaymentForm({
  billId,
  outstanding,
  onClose,
}: {
  billId: number
  outstanding: number
  onClose: () => void
}) {
  const qc = useQueryClient()
  const [amount, setAmount] = useState<number>(outstanding)
  const [method, setMethod] = useState<string>('cash')
  const [note, setNote] = useState('')

  const collectMutation = useMutation({
    mutationFn: (data: PaymentCreate) => billingAPI.createPayment(billId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.bills.detail(billId) })
      qc.invalidateQueries({ queryKey: qk.bills.payments(billId) })
      qc.invalidateQueries({ queryKey: qk.bills.paymentStatus(billId) })
      qc.invalidateQueries({ queryKey: qk.bills.stats })
      qc.invalidateQueries({ queryKey: qk.bills.all })
      toast.success('Đã ghi nhận thanh toán.')
      onClose()
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Ghi nhận thất bại.')),
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (amount <= 0) {
      toast.error('Số tiền phải lớn hơn 0.')
      return
    }
    if (amount > outstanding) {
      toast.error(`Số tiền không được vượt quá còn nợ (${fmtVND(outstanding)}).`)
      return
    }
    collectMutation.mutate({
      bill_id: billId,
      amount,
      payment_method: method as PaymentCreate['payment_method'],
      payment_date: new Date().toISOString(),
      notes: note || undefined,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="text-sm font-medium">Số tiền thu</label>
        <input
          type="number"
          min={1}
          max={outstanding}
          step={1000}
          value={amount}
          onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
          required
          className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono"
        />
        <div className="text-xs text-slate-500 mt-1">Tối đa: {fmtVND(outstanding)}</div>
      </div>
      <div>
        <label className="text-sm font-medium">Phương thức</label>
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
        >
          {PAYMENT_METHODS.map((m) => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="text-sm font-medium">Ghi chú</label>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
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
          disabled={collectMutation.isPending}
          className="px-4 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-60"
        >
          {collectMutation.isPending ? 'Đang lưu…' : 'Xác nhận thu'}
        </button>
      </div>
    </form>
  )
}
