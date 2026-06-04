'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Search,
} from 'lucide-react'

import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { authAPI } from '@/lib/api'
import { useAuth } from '@/hooks/use-auth'
import { qk } from '@/lib/query-keys'
import { ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { AuditLog } from '@/types'
import { ROLES } from '@/lib/permissions'

const PAGE_SIZE = 25

const ACTION_OPTIONS = [
  { value: 'all', label: 'Tất cả action' },
  { value: 'CREATE', label: 'CREATE' },
  { value: 'UPDATE', label: 'UPDATE' },
  { value: 'DELETE', label: 'DELETE' },
  { value: 'LOGIN', label: 'LOGIN' },
  { value: 'LOGOUT', label: 'LOGOUT' },
]

const ACTION_BADGE_CLS: Record<string, string> = {
  CREATE: 'bg-emerald-100 text-emerald-700',
  UPDATE: 'bg-blue-100 text-blue-700',
  DELETE: 'bg-rose-100 text-rose-700',
  LOGIN: 'bg-slate-100 text-slate-700',
  LOGOUT: 'bg-slate-100 text-slate-500',
}

function fmtDateTime(d?: string | null): string {
  if (!d) return '—'
  const date = new Date(d)
  if (Number.isNaN(date.getTime())) return '—'
  return format(date, 'dd/MM HH:mm:ss')
}

/** Pretty-print a JSON-like value. Accepts a string that may be JSON or null. */
function prettyJson(raw: unknown): string {
  if (raw == null || raw === '') return ''
  if (typeof raw === 'string') {
    try {
      return JSON.stringify(JSON.parse(raw), null, 2)
    } catch {
      return raw
    }
  }
  try {
    return JSON.stringify(raw, null, 2)
  } catch {
    return String(raw)
  }
}

function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export default function AuditLogsPage() {
  const { user, isLoading: authLoading } = useAuth()

  const [actionFilter, setActionFilter] = useState<string>('all')
  const [tableFilter, setTableFilter] = useState('')
  const [userIdFilter, setUserIdFilter] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)
  const [expanded, setExpanded] = useState<Set<number>>(new Set())

  const isAdmin = user?.role === ROLES.ADMIN

  // Build query params shared between list + count.
  const filterParams = useMemo(() => {
    const p: Record<string, string | number> = {}
    if (actionFilter !== 'all') p.action = actionFilter
    if (tableFilter.trim()) p.table_name = tableFilter.trim()
    const uid = Number(userIdFilter)
    if (userIdFilter && Number.isFinite(uid)) p.user_id = uid
    if (fromDate) p.start_date = new Date(fromDate).toISOString()
    if (toDate) {
      const end = new Date(toDate)
      end.setHours(23, 59, 59, 999)
      p.end_date = end.toISOString()
    }
    return p
  }, [actionFilter, tableFilter, userIdFilter, fromDate, toDate])

  const listParams = useMemo(
    () => ({ ...filterParams, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }),
    [filterParams, page],
  )

  const listQ = useQuery({
    queryKey: qk.auth.auditLogs(listParams),
    queryFn: () => authAPI.getAuditLogs(listParams as Parameters<typeof authAPI.getAuditLogs>[0]),
    enabled: isAdmin,
    retry: false,
  })

  const countQ = useQuery({
    queryKey: ['auth', 'audit-logs', 'count', filterParams] as const,
    queryFn: () => authAPI.getAuditLogsCount(filterParams as Parameters<typeof authAPI.getAuditLogsCount>[0]),
    enabled: isAdmin,
    retry: false,
  })

  const logs = listQ.data ?? []
  const total = countQ.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const toggleExpand = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const resetFilters = () => {
    setActionFilter('all')
    setTableFilter('')
    setUserIdFilter('')
    setFromDate('')
    setToDate('')
    setPage(1)
  }

  const handleExport = async () => {
    try {
      // Fetch up to 10k matching rows with the same filters.
      const exportRows = await authAPI.getAuditLogs({
        ...filterParams,
        limit: 10000,
        offset: 0,
      } as Parameters<typeof authAPI.getAuditLogs>[0])
      const stamp = new Date().toISOString().split('T')[0]
      downloadJson(`audit_logs_${stamp}.json`, {
        exported_at: new Date().toISOString(),
        filters: filterParams,
        count: exportRows.length,
        logs: exportRows,
      })
      toast.success(`Đã xuất ${exportRows.length} bản ghi.`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xuất JSON thất bại.')
    }
  }

  // ── Auth guards ────────────────────────────────────────────────────────
  if (authLoading) {
    return (
      <main className="p-6 flex items-center justify-center min-h-[40vh]">
        <LoadingSpinner />
      </main>
    )
  }
  if (!isAdmin) {
    return (
      <main className="p-6 max-w-3xl mx-auto">
        <div className="bg-amber-50 border border-amber-200 text-amber-900 p-6 rounded-2xl">
          <h2 className="font-bold mb-1">Chỉ admin xem được</h2>
          <p className="text-sm">
            Nhật ký hệ thống chứa thông tin nhạy cảm. Tài khoản hiện tại (
            <code className="bg-amber-100 px-1 rounded">{user?.role ?? 'unknown'}</code>) không có quyền truy cập.
          </p>
          <Link href={ROUTES.DASHBOARD} className="text-blue-600 text-sm font-semibold mt-3 inline-block">
            ← Quay lại Dashboard
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="p-6 space-y-5 max-w-[1300px] mx-auto">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex justify-between items-center flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold">Audit Logs</h2>
          <p className="text-sm text-slate-500">Mọi thao tác hệ thống — chỉ admin xem được</p>
        </div>
        <button
          onClick={handleExport}
          className="bg-slate-900 hover:bg-slate-800 text-white px-3 py-2 rounded-lg text-sm font-semibold flex items-center gap-1"
        >
          <Download className="w-4 h-4" />
          Export JSON
        </button>
      </div>

      {/* ── Filter bar ──────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-2">
        <select
          value={actionFilter}
          onChange={(e) => {
            setActionFilter(e.target.value)
            setPage(1)
          }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
        >
          {ACTION_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <input
          value={tableFilter}
          onChange={(e) => {
            setTableFilter(e.target.value)
            setPage(1)
          }}
          placeholder="Table (VD: appointments)"
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm min-w-[180px]"
        />
        <div className="relative min-w-[160px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={userIdFilter}
            onChange={(e) => {
              setUserIdFilter(e.target.value)
              setPage(1)
            }}
            placeholder="User ID"
            type="number"
            min={1}
            className="w-full pl-10 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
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
        {(actionFilter !== 'all' || tableFilter || userIdFilter || fromDate || toDate) && (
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
        ) : listQ.isError ? (
          <div className="p-10 text-center text-rose-600">
            Lỗi tải audit logs. Vui lòng thử lại.
          </div>
        ) : logs.length === 0 ? (
          <div className="p-10 text-center text-slate-500">
            Không có bản ghi nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="text-left px-5 py-3">Thời gian</th>
                  <th className="text-left">User ID</th>
                  <th className="text-left">Action</th>
                  <th className="text-left">Table</th>
                  <th className="text-left">Record</th>
                  <th className="text-left">IP</th>
                  <th></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <LogRow
                    key={log.id}
                    log={log}
                    isOpen={expanded.has(log.id)}
                    onToggle={() => toggleExpand(log.id)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-200 flex justify-between items-center text-sm">
            <div className="text-slate-500">
              Trang {page} / {totalPages} ·{' '}
              {new Intl.NumberFormat('vi-VN').format(total)} bản ghi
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
    </main>
  )
}

// ── Subcomponents ─────────────────────────────────────────────────────────────

function LogRow({
  log,
  isOpen,
  onToggle,
}: {
  log: AuditLog
  isOpen: boolean
  onToggle: () => void
}) {
  const action = (log.action || '').toUpperCase()
  const hasDiff = !!(log.old_values || log.new_values)
  const oldPretty = prettyJson(log.old_values)
  const newPretty = prettyJson(log.new_values)

  return (
    <>
      <tr className="hover:bg-slate-50">
        <td className="px-5 py-3 font-mono text-xs">{fmtDateTime(log.created_at)}</td>
        <td className="font-medium">{log.user_id ?? '—'}</td>
        <td>
          <span
            className={cn(
              'inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold',
              ACTION_BADGE_CLS[action] ?? 'bg-slate-100 text-slate-700',
            )}
          >
            {action}
          </span>
        </td>
        <td className="text-slate-600">{log.table_name || '—'}</td>
        <td className="font-mono text-xs">{log.record_id}</td>
        <td className="font-mono text-xs text-slate-500">{log.ip_address ?? '—'}</td>
        <td className="text-right pr-5">
          {hasDiff ? (
            <button
              onClick={onToggle}
              className="text-blue-600 text-xs font-semibold inline-flex items-center gap-0.5 hover:underline"
            >
              Diff
              {isOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          ) : (
            <span className="text-slate-300 text-xs">—</span>
          )}
        </td>
      </tr>
      {isOpen && hasDiff && (
        <tr className="bg-slate-50">
          <td colSpan={7} className="px-5 py-3">
            <div className="grid md:grid-cols-2 gap-3">
              <DiffPane title="OLD" body={oldPretty} tone="rose" />
              <DiffPane title="NEW" body={newPretty} tone="emerald" />
            </div>
            {log.user_agent && (
              <div className="mt-2 text-xs text-slate-500 font-mono truncate" title={log.user_agent}>
                UA: {log.user_agent}
              </div>
            )}
          </td>
        </tr>
      )}
    </>
  )
}

function DiffPane({ title, body, tone }: { title: string; body: string; tone: 'rose' | 'emerald' }) {
  const borderCls = tone === 'rose' ? 'border-rose-200' : 'border-emerald-200'
  const titleCls = tone === 'rose' ? 'text-rose-600' : 'text-emerald-600'
  return (
    <div className={cn('rounded-lg border bg-slate-900 overflow-hidden', borderCls)}>
      <div className={cn('px-3 py-1.5 text-xs font-semibold bg-slate-800', titleCls)}>{title}</div>
      <pre className="text-xs text-slate-100 p-3 overflow-auto max-h-64">
        {body || <span className="text-slate-500">— trống —</span>}
      </pre>
    </div>
  )
}
