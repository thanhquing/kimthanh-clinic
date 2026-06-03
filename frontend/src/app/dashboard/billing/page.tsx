'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import {
  AlertCircle,
  CheckCircle,
  FileText,
  Plus,
  Search,
  TrendingUp,
  X,
} from 'lucide-react'

import { Modal } from '@/components/ui/modal'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { billingAPI, type BillingStats } from '@/lib/api'
import { useBillList } from '@/hooks/use-bills'
import { usePatientList } from '@/hooks/use-patients'
import { qk } from '@/lib/query-keys'
import { getApiErrorMessage } from '@/lib/api-error'
import { ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { Can } from '@/components/auth/Can'
import { PERMISSIONS } from '@/lib/permissions'
import type { Bill, BillCreate, BillItemCreate, PaymentCreate, PaymentStatusEnum } from '@/types'

type StatusFilter = PaymentStatusEnum | 'all'

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'pending', label: 'PENDING' },
  { value: 'partial', label: 'PARTIAL' },
  { value: 'paid', label: 'PAID' },
  { value: 'cancelled', label: 'CANCELLED' },
]

const STATUS_BADGE_CLS: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-700',
  partial: 'bg-blue-100 text-blue-700',
  paid: 'bg-emerald-100 text-emerald-700',
  cancelled: 'bg-slate-100 text-slate-500',
}

const PAYMENT_METHODS = [
  { value: 'cash', label: 'Tiền mặt' },
  { value: 'card', label: 'Thẻ ngân hàng' },
  { value: 'bank_transfer', label: 'Chuyển khoản' },
  { value: 'insurance', label: 'Bảo hiểm' },
  { value: 'check', label: 'Séc' },
]

function fmtVND(n: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(n)) + ' ₫'
}

export default function BillingPage() {
  const router = useRouter()
  const qc = useQueryClient()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const [addOpen, setAddOpen] = useState(false)
  const [payTarget, setPayTarget] = useState<Bill | null>(null)

  // ── Queries ──────────────────────────────────────────────────────────────
  const billsQ = useBillList()
  const statsQ = useQuery({
    queryKey: qk.bills.stats,
    queryFn: () => billingAPI.getStats(),
  })
  const { data: patients = [] } = usePatientList()

  const patientById = useMemo(() => {
    const m = new Map<number, string>()
    for (const p of patients) m.set(p.id, `${p.last_name} ${p.first_name}`.trim())
    return m
  }, [patients])

  // Client-side filter — BE list returns all bills user has access to.
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const from = fromDate ? new Date(fromDate).getTime() : -Infinity
    let to = toDate ? new Date(toDate).getTime() : Infinity
    if (Number.isFinite(to)) to += 24 * 3600 * 1000 - 1
    return (billsQ.data ?? []).filter((b) => {
      if (statusFilter !== 'all' && b.payment_status !== statusFilter) return false
      const ts = new Date(b.bill_date).getTime()
      if (ts < from || ts > to) return false
      if (q) {
        const patientName = (patientById.get(b.patient_id) || '').toLowerCase()
        if (!b.bill_id.toLowerCase().includes(q) && !patientName.includes(q)) return false
      }
      return true
    })
  }, [billsQ.data, search, statusFilter, fromDate, toDate, patientById])

  const stats: BillingStats = statsQ.data ?? {
    month_revenue: 0,
    outstanding: 0,
    today_paid: 0,
    month_count: 0,
  }

  return (
    <main className="p-6 space-y-5 max-w-[1300px] mx-auto">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex justify-between items-center gap-3 flex-wrap">
        <div>
          <h2 className="text-xl font-bold">Hoá đơn</h2>
          <p className="text-sm text-slate-500">Quản lý thanh toán &amp; doanh thu</p>
        </div>
        <Can permission={PERMISSIONS.BILLING_CREATE}>
          <button
            onClick={() => setAddOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-lg font-semibold flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Tạo hoá đơn
          </button>
        </Can>
      </div>

      {/* ── KPI cards ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard
          icon={<TrendingUp className="w-5 h-5" />}
          value={fmtVND(stats.month_revenue)}
          label="Doanh thu tháng"
          color="emerald"
        />
        <KpiCard
          icon={<AlertCircle className="w-5 h-5" />}
          value={fmtVND(stats.outstanding)}
          label="Outstanding"
          color="rose"
        />
        <KpiCard
          icon={<CheckCircle className="w-5 h-5" />}
          value={fmtVND(stats.today_paid)}
          label="Đã thu hôm nay"
          color="blue"
        />
        <KpiCard
          icon={<FileText className="w-5 h-5" />}
          value={stats.month_count.toString()}
          label="Số HĐ tháng"
          color="amber"
        />
      </div>

      {/* ── Filter bar ──────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã hoặc bệnh nhân…"
            className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-blue-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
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
        {(search || fromDate || toDate || statusFilter !== 'all') && (
          <button
            onClick={() => {
              setSearch('')
              setStatusFilter('all')
              setFromDate('')
              setToDate('')
            }}
            className="text-sm text-slate-500 hover:text-slate-900"
          >
            Xoá bộ lọc
          </button>
        )}
      </div>

      {/* ── Table ───────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {billsQ.isPending ? (
          <div className="p-10 flex items-center justify-center"><LoadingSpinner /></div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-slate-500">
            Không có hoá đơn phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="text-left px-5 py-3">Mã HĐ</th>
                  <th className="text-left">Bệnh nhân</th>
                  <th className="text-left">Ngày</th>
                  <th className="text-right">Tổng</th>
                  <th className="text-right">Đã thu</th>
                  <th className="text-right">Còn nợ</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((b) => {
                  const owe = (b.total_amount ?? 0) - (b.paid_amount ?? 0)
                  return (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td
                        onClick={() => router.push(`${ROUTES.BILLING}/${b.id}`)}
                        className="px-5 py-3 font-mono text-xs cursor-pointer text-blue-600 hover:underline"
                      >
                        {b.bill_id}
                      </td>
                      <td className="font-medium">
                        {patientById.get(b.patient_id) ?? `BN #${b.patient_id}`}
                      </td>
                      <td className="text-slate-600">{format(new Date(b.bill_date), 'dd/MM/yyyy')}</td>
                      <td className="text-right font-bold">{fmtVND(b.total_amount ?? 0)}</td>
                      <td className="text-right text-emerald-600">{fmtVND(b.paid_amount ?? 0)}</td>
                      <td className={cn('text-right', owe > 0 && 'text-rose-600 font-semibold')}>
                        {fmtVND(owe)}
                      </td>
                      <td>
                        <span
                          className={cn(
                            'inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold',
                            STATUS_BADGE_CLS[b.payment_status] ?? 'bg-slate-100 text-slate-700',
                          )}
                        >
                          {b.payment_status.toUpperCase()}
                        </span>
                      </td>
                      <td className="text-right pr-5 py-3 whitespace-nowrap space-x-3">
                        <button
                          onClick={() => router.push(`${ROUTES.BILLING}/${b.id}`)}
                          className="text-blue-600 text-xs font-semibold hover:underline"
                        >
                          Xem
                        </button>
                        {owe > 0 && b.payment_status !== 'cancelled' && (
                          <button
                            onClick={() => setPayTarget(b)}
                            className="text-emerald-600 text-xs font-semibold hover:underline"
                          >
                            Thu tiền
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Modals ─────────────────────────────────────────────────────── */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Tạo hoá đơn mới"
        size="xl"
      >
        <CreateBillForm onClose={() => setAddOpen(false)} />
      </Modal>

      <Modal
        open={payTarget !== null}
        onClose={() => setPayTarget(null)}
        title={payTarget ? `Thu tiền · ${payTarget.bill_id}` : ''}
        subtitle={
          payTarget
            ? `${patientById.get(payTarget.patient_id) ?? `BN #${payTarget.patient_id}`} · Còn nợ ${fmtVND((payTarget.total_amount ?? 0) - (payTarget.paid_amount ?? 0))}`
            : undefined
        }
      >
        {payTarget && (
          <CollectPaymentForm
            bill={payTarget}
            onClose={() => setPayTarget(null)}
          />
        )}
      </Modal>
    </main>
  )
}

// ── Subcomponents ─────────────────────────────────────────────────────────────

function KpiCard({
  icon,
  value,
  label,
  color,
}: {
  icon: React.ReactNode
  value: string
  label: string
  color: 'emerald' | 'rose' | 'blue' | 'amber'
}) {
  const colorCls: Record<string, string> = {
    emerald: 'bg-emerald-100 text-emerald-600',
    rose: 'bg-rose-100 text-rose-600',
    blue: 'bg-blue-100 text-blue-600',
    amber: 'bg-amber-100 text-amber-600',
  }
  return (
    <div className="bg-white p-4 rounded-2xl border border-slate-200 flex items-center gap-3">
      <div className={cn('w-10 h-10 rounded-lg grid place-items-center shrink-0', colorCls[color])}>
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-lg font-bold truncate">{value}</div>
        <div className="text-xs text-slate-500 truncate">{label}</div>
      </div>
    </div>
  )
}

interface LineItem {
  id: string
  item_name: string
  quantity: number
  unit_price: number
}

function CreateBillForm({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient()
  const { data: patients = [] } = usePatientList()

  const [patientId, setPatientId] = useState<number | ''>('')
  const [items, setItems] = useState<LineItem[]>([
    { id: crypto.randomUUID(), item_name: '', quantity: 1, unit_price: 0 },
  ])
  const [discount, setDiscount] = useState(0)
  const [vatPct, setVatPct] = useState(0)

  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + i.quantity * i.unit_price, 0),
    [items],
  )
  const tax = useMemo(() => Math.round((subtotal * vatPct) / 100), [subtotal, vatPct])
  const total = useMemo(() => Math.max(0, subtotal + tax - discount), [subtotal, tax, discount])

  const createBill = useMutation({
    mutationFn: (data: BillCreate) => billingAPI.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.bills.all })
      qc.invalidateQueries({ queryKey: qk.bills.stats })
      toast.success('Đã tạo hoá đơn.')
      onClose()
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Tạo hoá đơn thất bại.')),
  })

  const addLine = () =>
    setItems((prev) => [...prev, { id: crypto.randomUUID(), item_name: '', quantity: 1, unit_price: 0 }])

  const updateLine = (id: string, patch: Partial<LineItem>) =>
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)))

  const removeLine = (id: string) =>
    setItems((prev) => prev.filter((i) => i.id !== id))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!patientId) {
      toast.error('Vui lòng chọn bệnh nhân.')
      return
    }
    const validItems = items.filter((i) => i.item_name.trim() && i.quantity > 0)
    if (validItems.length === 0) {
      toast.error('Vui lòng nhập ít nhất 1 dòng dịch vụ.')
      return
    }
    const now = new Date()
    const due = new Date(now)
    due.setDate(due.getDate() + 30)
    const billItems: BillItemCreate[] = validItems.map((i) => ({
      item_name: i.item_name,
      quantity: i.quantity,
      unit_price: i.unit_price,
      total_price: i.quantity * i.unit_price,
    }))
    createBill.mutate({
      patient_id: Number(patientId),
      bill_date: now.toISOString(),
      due_date: due.toISOString(),
      subtotal,
      tax_amount: tax,
      discount_amount: discount,
      total_amount: total,
      bill_items: billItems,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="text-sm font-medium">Bệnh nhân *</label>
        <select
          value={patientId}
          onChange={(e) => setPatientId(e.target.value ? Number(e.target.value) : '')}
          required
          className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
        >
          <option value="">-- Chọn bệnh nhân --</option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.last_name} {p.first_name} · {p.phone}
            </option>
          ))}
        </select>
      </div>

      <div className="border border-slate-200 rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="text-left px-3 py-2">Dịch vụ / Thuốc</th>
              <th className="text-right py-2 w-20">SL</th>
              <th className="text-right py-2 w-32">Đơn giá</th>
              <th className="text-right pr-3 py-2 w-32">Thành tiền</th>
              <th className="w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((it) => (
              <tr key={it.id}>
                <td className="p-2">
                  <input
                    value={it.item_name}
                    onChange={(e) => updateLine(it.id, { item_name: e.target.value })}
                    placeholder="VD: Khám nội tổng quát"
                    className="w-full border border-slate-200 rounded px-2 py-1 text-sm"
                  />
                </td>
                <td className="p-2">
                  <input
                    type="number"
                    min={1}
                    value={it.quantity}
                    onChange={(e) => updateLine(it.id, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                    className="w-full border border-slate-200 rounded px-2 py-1 text-sm text-right"
                  />
                </td>
                <td className="p-2">
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={it.unit_price}
                    onChange={(e) => updateLine(it.id, { unit_price: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full border border-slate-200 rounded px-2 py-1 text-sm text-right"
                  />
                </td>
                <td className="pr-3 text-right font-semibold">
                  {fmtVND(it.quantity * it.unit_price)}
                </td>
                <td className="p-2 text-right">
                  <button
                    type="button"
                    onClick={() => removeLine(it.id)}
                    disabled={items.length === 1}
                    className="text-slate-400 hover:text-rose-600 disabled:opacity-30"
                    aria-label="Xoá dòng"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        onClick={addLine}
        className="text-blue-600 text-sm font-semibold"
      >
        + Thêm dòng
      </button>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-sm font-medium">Giảm giá (₫)</label>
          <input
            type="number"
            min={0}
            step={1000}
            value={discount}
            onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
            className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-sm font-medium">VAT (%)</label>
          <input
            type="number"
            min={0}
            max={100}
            value={vatPct}
            onChange={(e) => setVatPct(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
            className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="bg-slate-50 rounded-lg p-3 space-y-1 text-sm">
        <div className="flex justify-between text-slate-600">
          <span>Tạm tính</span>
          <span>{fmtVND(subtotal)}</span>
        </div>
        {tax > 0 && (
          <div className="flex justify-between text-slate-600">
            <span>VAT {vatPct}%</span>
            <span>+{fmtVND(tax)}</span>
          </div>
        )}
        {discount > 0 && (
          <div className="flex justify-between text-slate-600">
            <span>Giảm giá</span>
            <span>−{fmtVND(discount)}</span>
          </div>
        )}
        <div className="flex justify-between items-center pt-2 border-t border-slate-200">
          <span className="font-semibold">Tổng cộng</span>
          <span className="text-xl font-bold text-blue-700">{fmtVND(total)}</span>
        </div>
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
          disabled={createBill.isPending}
          className="px-4 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-60"
        >
          {createBill.isPending ? 'Đang tạo…' : 'Tạo hoá đơn'}
        </button>
      </div>
    </form>
  )
}

function CollectPaymentForm({ bill, onClose }: { bill: Bill; onClose: () => void }) {
  const qc = useQueryClient()
  const owe = (bill.total_amount ?? 0) - (bill.paid_amount ?? 0)
  const [amount, setAmount] = useState<number>(owe)
  const [method, setMethod] = useState<string>('cash')
  const [note, setNote] = useState('')

  const collectMutation = useMutation({
    mutationFn: (data: PaymentCreate) => billingAPI.createPayment(bill.id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.bills.all })
      qc.invalidateQueries({ queryKey: qk.bills.stats })
      qc.invalidateQueries({ queryKey: qk.bills.payments(bill.id) })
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
    if (amount > owe) {
      toast.error(`Số tiền không được vượt quá còn nợ (${fmtVND(owe)}).`)
      return
    }
    collectMutation.mutate({
      bill_id: bill.id,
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
          max={owe}
          step={1000}
          value={amount}
          onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
          required
          className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono"
        />
        <div className="text-xs text-slate-500 mt-1">Tối đa: {fmtVND(owe)}</div>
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
