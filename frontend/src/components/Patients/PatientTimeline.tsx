'use client'

import { format } from 'date-fns'
import { cn } from '@/lib/utils'
import type { Appointment, Bill, MedicalRecord } from '@/types/api'

type Variant = 'green' | 'blue' | 'amber' | 'slate'

interface TimelineItem {
  key: string
  ts: number
  date: Date
  title: string
  description: string
  variant: Variant
}

interface Props {
  appointments: Appointment[]
  records: MedicalRecord[]
  bills: Bill[]
  isLoading?: boolean
}

const DOT_CLS: Record<Variant, string> = {
  green: 'bg-emerald-500',
  blue: 'bg-blue-500',
  amber: 'bg-amber-500',
  slate: 'bg-slate-400',
}

function fmtVND(n?: number | null): string {
  if (typeof n !== 'number') return '—'
  return new Intl.NumberFormat('vi-VN').format(n) + ' ₫'
}

function buildItems(
  appointments: Appointment[],
  records: MedicalRecord[],
  bills: Bill[],
): TimelineItem[] {
  const items: TimelineItem[] = []

  for (const a of appointments) {
    const d = new Date(a.scheduled_datetime)
    if (Number.isNaN(d.getTime())) continue
    items.push({
      key: `appt-${a.id}`,
      ts: d.getTime(),
      date: d,
      title: `Lịch hẹn · ${a.reason || 'Khám bệnh'}`,
      description:
        a.queue_number
          ? `STT ${a.queue_number} · ${a.queue_type === 'PRIORITY' ? 'PRIORITY' : 'NORMAL'}`
          : `Trạng thái: ${a.status}`,
      variant: a.status === 'completed' ? 'green' : a.status === 'cancelled' || a.status === 'no_show' ? 'slate' : 'blue',
    })
  }

  for (const r of records) {
    const d = new Date(r.visit_date)
    if (Number.isNaN(d.getTime())) continue
    items.push({
      key: `rec-${r.id}`,
      ts: d.getTime(),
      date: d,
      title: `Hồ sơ khám · ${r.diagnosis || 'Chưa có chẩn đoán'}`,
      description: r.chief_complaint || r.treatment_plan || '—',
      variant: 'green',
    })
  }

  for (const b of bills) {
    const d = new Date(b.bill_date)
    if (Number.isNaN(d.getTime())) continue
    const paidLabel = b.payment_status === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán'
    items.push({
      key: `bill-${b.id}`,
      ts: d.getTime(),
      date: d,
      title: `Hoá đơn ${b.bill_id} · ${fmtVND(b.total_amount)}`,
      description: paidLabel,
      variant: b.payment_status === 'paid' ? 'amber' : 'slate',
    })
  }

  return items.sort((a, b) => b.ts - a.ts)
}

export function PatientTimeline({ appointments, records, bills, isLoading }: Props) {
  const items = buildItems(appointments, records, bills)

  if (isLoading) {
    return <div className="text-sm text-slate-500">Đang tải timeline…</div>
  }
  if (items.length === 0) {
    return <div className="text-sm text-slate-500">Chưa có hoạt động nào.</div>
  }

  return (
    <ol className="relative border-l-2 border-slate-200 pl-5 space-y-5">
      {items.map((item) => (
        <li key={item.key} className="relative">
          <span
            className={cn(
              'absolute -left-[26px] mt-1 w-3 h-3 rounded-full ring-4 ring-white',
              DOT_CLS[item.variant],
            )}
          />
          <div className="text-xs text-slate-500">{format(item.date, 'dd/MM/yyyy HH:mm')}</div>
          <div className="font-semibold mt-0.5">{item.title}</div>
          <div className="text-sm text-slate-600">{item.description}</div>
        </li>
      ))}
    </ol>
  )
}
