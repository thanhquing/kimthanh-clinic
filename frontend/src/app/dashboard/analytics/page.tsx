'use client'

import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Download } from 'lucide-react'

import {
  analyticsAPI,
  billingAPI,
  dashboardAPI,
  type AnalyticsRangeParams,
  type FunnelPoint,
  type RetentionCohort,
  type RevenueByMethodPoint,
  type TopDoctorPoint,
} from '@/lib/api'
import { qk } from '@/lib/query-keys'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { cn } from '@/lib/utils'

function fmtVND(n: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(n)) + ' ₫'
}

function fmtVNDShort(n: number): string {
  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(1).replace(/\.0$/, '') + 'tỷ ₫'
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'tr ₫'
  if (n >= 1_000) return (n / 1_000).toFixed(0) + 'k ₫'
  return fmtVND(n)
}

function fmtNum(n: number): string {
  return new Intl.NumberFormat('vi-VN').format(n)
}

/** Trigger a browser download of the given CSV string. */
function downloadCsv(filename: string, csv: string) {
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function csvEscape(v: string | number): string {
  const s = String(v ?? '')
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

export default function AnalyticsPage() {
  const today = useMemo(() => new Date(), [])
  const defaultFrom = useMemo(() => {
    const d = new Date(today)
    d.setDate(d.getDate() - 30)
    return d.toISOString().split('T')[0]
  }, [today])
  const defaultTo = useMemo(() => today.toISOString().split('T')[0], [today])

  const [fromDate, setFromDate] = useState(defaultFrom)
  const [toDate, setToDate] = useState(defaultTo)

  const range: AnalyticsRangeParams = useMemo(
    () => ({ from: fromDate || undefined, to: toDate || undefined }),
    [fromDate, toDate],
  )

  // ── KPI sources ─────────────────────────────────────────────────────────
  // Dashboard stats for absolute counts; billing stats for monthly revenue (more accurate VND).
  const dashStatsQ = useQuery({
    queryKey: qk.dashboard.stats,
    queryFn: () => dashboardAPI.getStats(),
  })
  const billStatsQ = useQuery({
    queryKey: qk.bills.stats,
    queryFn: () => billingAPI.getStats(),
  })

  const funnelQ = useQuery({
    queryKey: qk.dashboard.analytics.funnel(range as Record<string, unknown>),
    queryFn: () => analyticsAPI.getFunnel(range),
  })
  const revenueByMethodQ = useQuery({
    queryKey: qk.dashboard.analytics.revenueByMethod(range as Record<string, unknown>),
    queryFn: () => analyticsAPI.getRevenueByMethod(range),
  })
  const topDoctorsQ = useQuery({
    queryKey: qk.dashboard.analytics.topDoctors(range as Record<string, unknown>),
    queryFn: () => analyticsAPI.getTopDoctors({ ...range, limit: 5 }),
  })
  const retentionQ = useQuery({
    queryKey: qk.dashboard.analytics.retentionCohort({ cohorts: 5, horizon: 6 }),
    queryFn: () => analyticsAPI.getRetentionCohort({ cohorts: 5, horizon: 6 }),
  })

  // ── KPI derived values ──────────────────────────────────────────────────
  const totalRevenue = billStatsQ.data?.month_revenue ?? 0
  const totalAppointments = funnelQ.data?.[0]?.value ?? dashStatsQ.data?.totalAppointments ?? 0
  const newPatients = dashStatsQ.data?.totalPatients ?? 0
  const funnelData = funnelQ.data ?? []
  const booked = funnelData[0]?.value ?? 0
  const completed = funnelData[2]?.value ?? 0
  const noShowRate = booked > 0 ? ((booked - completed) / booked) * 100 : 0

  const handleExportCsv = () => {
    const rows: (string | number)[][] = []
    rows.push(['# Báo cáo phân tích', `${fromDate} → ${toDate}`])
    rows.push([])
    rows.push(['Funnel'])
    rows.push(['Bước', 'Số lượng'])
    for (const f of funnelData) rows.push([f.label, f.value])
    rows.push([])
    rows.push(['Doanh thu theo phương thức'])
    rows.push(['Phương thức', 'VND'])
    for (const r of revenueByMethodQ.data ?? []) rows.push([r.label, r.value])
    rows.push([])
    rows.push(['Top bác sĩ (ca khám)'])
    rows.push(['Bác sĩ', 'Số ca'])
    for (const d of topDoctorsQ.data ?? []) rows.push([d.name, d.count])
    rows.push([])
    if (retentionQ.data) {
      rows.push(['Cohort retention (%)'])
      rows.push(['Cohort', ...retentionQ.data.month_offsets])
      retentionQ.data.matrix.forEach((row, i) => {
        rows.push([retentionQ.data!.cohort_labels[i], ...row])
      })
    }
    const csv = rows.map((r) => r.map(csvEscape).join(',')).join('\n')
    downloadCsv(`analytics_${fromDate}_${toDate}.csv`, csv)
    toast.success('Đã xuất CSV.')
  }

  return (
    <main className="p-6 space-y-5 max-w-[1300px] mx-auto">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex justify-between items-center flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold">Thống kê</h2>
          <p className="text-sm text-slate-500">Phân tích toàn phòng khám</p>
        </div>
        <div className="flex gap-2 flex-wrap">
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
          <button
            onClick={handleExportCsv}
            className="bg-slate-900 hover:bg-slate-800 text-white px-3 py-2 rounded-lg text-sm font-semibold flex items-center gap-1"
          >
            <Download className="w-4 h-4" />
            CSV
          </button>
        </div>
      </div>

      {/* ── KPI cards ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard label="Doanh thu (tháng)" value={fmtVNDShort(totalRevenue)} />
        <KpiCard label="Lịch hẹn (kỳ)" value={fmtNum(totalAppointments)} />
        <KpiCard label="Bệnh nhân tổng" value={fmtNum(newPatients)} />
        <KpiCard label="No-show rate" value={`${noShowRate.toFixed(1)}%`} />
      </div>

      {/* ── Chart grid ──────────────────────────────────────────────────── */}
      <div className="grid lg:grid-cols-2 gap-4">
        <Card title="Funnel lịch hẹn">
          {funnelQ.isPending ? (
            <LoadingSpinner />
          ) : funnelData.length === 0 || booked === 0 ? (
            <EmptyMsg>Không có lịch hẹn trong kỳ.</EmptyMsg>
          ) : (
            <FunnelChart data={funnelData} />
          )}
        </Card>

        <Card title="Doanh thu theo phương thức">
          {revenueByMethodQ.isPending ? (
            <LoadingSpinner />
          ) : (revenueByMethodQ.data?.length ?? 0) === 0 ? (
            <EmptyMsg>Chưa có thanh toán nào trong kỳ.</EmptyMsg>
          ) : (
            <RevenuePieChart data={revenueByMethodQ.data!} />
          )}
        </Card>

        <Card title="Top bác sĩ (ca khám hoàn tất)">
          {topDoctorsQ.isPending ? (
            <LoadingSpinner />
          ) : (topDoctorsQ.data?.length ?? 0) === 0 ? (
            <EmptyMsg>Chưa có ca khám hoàn tất nào trong kỳ.</EmptyMsg>
          ) : (
            <TopDoctorsChart data={topDoctorsQ.data!} />
          )}
        </Card>

        <Card title="Cohort bệnh nhân quay lại">
          {retentionQ.isPending ? (
            <LoadingSpinner />
          ) : !retentionQ.data ? (
            <EmptyMsg>Không có dữ liệu.</EmptyMsg>
          ) : (
            <RetentionHeatmap data={retentionQ.data} />
          )}
        </Card>
      </div>
    </main>
  )
}

// ── Subcomponents ─────────────────────────────────────────────────────────────

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5">
      <h3 className="font-bold mb-3">{title}</h3>
      <div className="min-h-[180px] flex flex-col">
        {children}
      </div>
    </div>
  )
}

function KpiCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200">
      <div className="text-sm text-slate-500">{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
    </div>
  )
}

function EmptyMsg({ children }: { children: React.ReactNode }) {
  return <div className="flex-1 grid place-items-center text-sm text-slate-400">{children}</div>
}

function FunnelChart({ data }: { data: FunnelPoint[] }) {
  const max = Math.max(...data.map((d) => d.value), 1)
  return (
    <div>
      {data.map((d) => (
        <div key={d.label} className="mb-2">
          <div className="flex justify-between text-sm mb-1">
            <span>{d.label}</span>
            <span className="font-semibold">{fmtNum(d.value)}</span>
          </div>
          <div
            className="h-7 rounded-lg transition-all"
            style={{
              width: `${(d.value / max) * 100}%`,
              minWidth: d.value > 0 ? '8px' : 0,
              background: d.color,
            }}
          />
        </div>
      ))}
    </div>
  )
}

function RevenuePieChart({ data }: { data: RevenueByMethodPoint[] }) {
  const total = data.reduce((s, d) => s + d.value, 0)
  if (total === 0) return <EmptyMsg>Tổng doanh thu = 0.</EmptyMsg>

  // SVG donut — circumference = 100 (stroke-dasharray maths simpler).
  // Each slice gets a percent of 100; rotate cursor by accumulated offset.
  let offset = 0
  const radius = 16
  const slices = data.map((d) => {
    const pct = (d.value / total) * 100
    const slice = {
      key: d.method,
      pct,
      label: d.label,
      value: d.value,
      color: d.color,
      offset,
    }
    offset += pct
    return slice
  })

  return (
    <div>
      <div className="flex justify-center">
        <svg width="200" height="200" viewBox="0 0 32 32" className="transform -rotate-90">
          {slices.map((s) => (
            <circle
              key={s.key}
              r={radius}
              cx="16"
              cy="16"
              fill="transparent"
              stroke={s.color}
              strokeWidth="32"
              strokeDasharray={`${s.pct} 100`}
              strokeDashoffset={-s.offset}
              pathLength="100"
            />
          ))}
          <circle r="9" cx="16" cy="16" fill="#fff" />
        </svg>
      </div>
      <div className="grid grid-cols-3 text-xs text-center mt-3 gap-2">
        {slices.map((s) => (
          <div key={s.key} className="min-w-0">
            <div className="w-3 h-3 rounded mx-auto mb-1" style={{ background: s.color }} />
            <div className="truncate">
              {s.label} <span className="font-semibold">{s.pct.toFixed(0)}%</span>
            </div>
            <div className="text-slate-500 truncate">{fmtVNDShort(s.value)}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

function TopDoctorsChart({ data }: { data: TopDoctorPoint[] }) {
  const max = Math.max(...data.map((d) => d.count), 1)
  return (
    <div>
      {data.map((d) => (
        <div key={d.doctor_id} className="flex items-center gap-3 py-1.5 text-sm">
          <span className="w-32 truncate" title={d.name}>{d.name}</span>
          <div className="flex-1 h-3 bg-slate-100 rounded">
            <div className="h-3 bg-blue-600 rounded transition-all" style={{ width: `${(d.count / max) * 100}%` }} />
          </div>
          <span className="font-semibold w-10 text-right">{d.count}</span>
        </div>
      ))}
    </div>
  )
}

function RetentionHeatmap({ data }: { data: RetentionCohort }) {
  // Grid: 1 header row (cohort label cell + month-offset headers) + N cohort rows.
  // Cell opacity scales with % value to mimic a heatmap.
  const cols = data.month_offsets.length
  const gridTemplate = `60px repeat(${cols}, minmax(0, 1fr))`

  return (
    <div className="text-[10px] text-center" style={{ display: 'grid', gridTemplateColumns: gridTemplate, gap: '4px' }}>
      <div />
      {data.month_offsets.map((m) => (
        <div key={m} className="text-slate-500 font-medium py-1">{m}</div>
      ))}
      {data.cohort_labels.map((cohort, rowIdx) => (
        <div key={cohort} className="contents">
          <div className="text-slate-500 font-medium self-center text-left pl-1">{cohort}</div>
          {data.matrix[rowIdx].map((pct, colIdx) => (
            <div
              key={colIdx}
              className={cn(
                'rounded py-1.5 font-medium',
                pct > 0 ? 'text-white' : 'text-slate-400 bg-slate-50',
              )}
              style={pct > 0 ? { background: `rgba(37, 99, 235, ${Math.max(0.15, pct / 100)})` } : undefined}
              title={`Cohort ${cohort} · ${data.month_offsets[colIdx]}: ${pct}% quay lại`}
            >
              {pct > 0 ? `${pct}%` : '—'}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
