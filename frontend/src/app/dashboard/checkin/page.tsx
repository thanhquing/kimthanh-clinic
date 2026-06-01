'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { Camera, Check, Loader2, Printer, QrCode, Search, X } from 'lucide-react'

import { appointmentsAPI, type AppointmentCheckinLookup } from '@/lib/api'
import { getApiErrorMessage } from '@/lib/api-error'
import { cn } from '@/lib/utils'
import { printWithSize } from '@/lib/print'
import { useClinicSettings } from '@/hooks/use-settings'
import { useLanguage } from '@/hooks/use-language'
import QueueTicket from '@/components/print/QueueTicket'

type FilterKey = 'all' | 'waiting' | 'checked_in' | 'in_progress' | 'done'

const TODAY_QUERY_KEY = ['appointments', 'today'] as const

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'waiting', label: 'Chưa đến' },
  { key: 'checked_in', label: 'Đã check-in' },
  { key: 'in_progress', label: 'Đang khám' },
  { key: 'done', label: 'Xong' },
]

function statusBadgeClasses(appt: AppointmentCheckinLookup): string {
  if (appt.status === 'completed') return 'bg-emerald-100 text-emerald-700'
  if (appt.status === 'in_progress') return 'bg-amber-100 text-amber-700'
  if (appt.status === 'cancelled' || appt.status === 'no_show') return 'bg-rose-100 text-rose-700'
  if (appt.check_in_time) return 'bg-blue-100 text-blue-700'
  if (appt.status === 'confirmed') return 'bg-violet-100 text-violet-700'
  return 'bg-slate-100 text-slate-600'
}

function statusLabel(appt: AppointmentCheckinLookup): string {
  if (appt.status === 'completed') return 'COMPLETED'
  if (appt.status === 'in_progress') return 'IN_PROGRESS'
  if (appt.status === 'cancelled') return 'CANCELLED'
  if (appt.status === 'no_show') return 'NO_SHOW'
  if (appt.check_in_time) return 'CHECKED_IN'
  if (appt.status === 'confirmed') return 'CONFIRMED'
  return 'SCHEDULED'
}

function bucketFor(appt: AppointmentCheckinLookup): FilterKey {
  if (appt.status === 'completed') return 'done'
  if (appt.status === 'in_progress') return 'in_progress'
  if (appt.status === 'cancelled' || appt.status === 'no_show') return 'done'
  if (appt.check_in_time) return 'checked_in'
  return 'waiting'
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export default function CheckinPage() {
  const qc = useQueryClient()
  const { t } = useLanguage()
  const { data: clinic } = useClinicSettings()
  const [query, setQuery] = useState('')
  const [isSearching, setIsSearching] = useState(false)
  const [matches, setMatches] = useState<AppointmentCheckinLookup[]>([])
  const [searchPerformed, setSearchPerformed] = useState(false)
  const [isCheckingIn, setIsCheckingIn] = useState<number | null>(null)
  const [filter, setFilter] = useState<FilterKey>('all')
  const [scannerOpen, setScannerOpen] = useState(false)
  // Selected ticket for printing; mounted hidden, revealed only during @media print.
  const [printingTicket, setPrintingTicket] = useState<{
    appointment: AppointmentCheckinLookup
    queueNumber: string
    patientName: string
  } | null>(null)

  const handlePrintTicket = useCallback((appt: AppointmentCheckinLookup) => {
    if (!appt.queue_number) {
      toast.error('Bệnh nhân chưa được cấp số thứ tự.')
      return
    }
    setPrintingTicket({
      appointment: appt,
      queueNumber: appt.queue_number,
      patientName: appt.patient_name,
    })
    // Defer one tick so the QueueTicket DOM mounts before the print dialog snapshots it.
    setTimeout(() => printWithSize('ticket'), 0)
  }, [])

  const today = useQuery({
    queryKey: TODAY_QUERY_KEY,
    queryFn: () => appointmentsAPI.listToday(),
    refetchInterval: 15_000,
  })

  const todayList = today.data ?? []

  const counts = useMemo(() => {
    const buckets: Record<FilterKey, number> = {
      all: todayList.length,
      waiting: 0, checked_in: 0, in_progress: 0, done: 0,
    }
    for (const a of todayList) buckets[bucketFor(a)]++
    return buckets
  }, [todayList])

  const filteredList = useMemo(() => {
    if (filter === 'all') return todayList
    return todayList.filter((a) => bucketFor(a) === filter)
  }, [todayList, filter])

  const runSearch = useCallback(async (raw: string) => {
    const trimmed = raw.trim()
    if (trimmed.length < 3) {
      toast.error('Vui lòng nhập tối thiểu 3 ký tự (SĐT hoặc mã đặt lịch).')
      return
    }
    setIsSearching(true)
    try {
      const results = await appointmentsAPI.lookup(trimmed)
      setMatches(results)
      setSearchPerformed(true)
      if (results.length === 0) {
        toast.error('Không tìm thấy lịch hẹn hôm nay khớp với từ khoá này.')
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Tra cứu thất bại.'))
    } finally {
      setIsSearching(false)
    }
  }, [])

  const handleCheckIn = useCallback(async (appt: AppointmentCheckinLookup) => {
    setIsCheckingIn(appt.id)
    try {
      const updated = await appointmentsAPI.checkIn(appt.id)
      toast.success(`Đã check-in ${updated.patient_name}${updated.queue_number ? ` · ${updated.queue_number}` : ''}`)
      setMatches((prev) => prev.map((m) => (m.id === updated.id ? updated : m)))
      qc.invalidateQueries({ queryKey: TODAY_QUERY_KEY })
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Check-in thất bại.'))
    } finally {
      setIsCheckingIn(null)
    }
  }, [qc])

  const handleScanResult = useCallback((value: string) => {
    setScannerOpen(false)
    let parsed = value.trim()
    // QR encoded by the booking flow looks like `${baseUrl}/public/checkin/${appointment_id}`
    const match = parsed.match(/\/public\/checkin\/([A-Za-z0-9-]+)/)
    if (match) parsed = match[1]
    setQuery(parsed)
    runSearch(parsed)
  }, [runSearch])

  const clearSearch = () => {
    setQuery('')
    setMatches([])
    setSearchPerformed(false)
  }

  return (
    <main className="p-6 space-y-5 max-w-[1100px] mx-auto">
      <section className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white rounded-3xl p-6 shadow-lg">
        <div className="flex items-center gap-3">
          <QrCode className="w-6 h-6" />
          <h2 className="text-xl font-bold">Quét QR hoặc nhập SĐT / Mã đặt lịch</h2>
        </div>
        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault()
            runSearch(query)
          }}
        >
          <div className="flex-1 relative">
            <input
              className="w-full rounded-xl px-4 py-3.5 pr-10 text-slate-900 text-lg outline-none shadow-sm"
              placeholder="VD: 0901234567 hoặc KT-103"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
              autoComplete="off"
            />
            {query && (
              <button
                type="button"
                onClick={clearSearch}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                aria-label="Xoá tra cứu"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className="bg-white text-blue-700 px-5 py-3 rounded-xl font-bold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isSearching ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
            Tìm
          </button>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="bg-blue-800/40 hover:bg-blue-800/60 text-white px-5 py-3 rounded-xl font-bold flex items-center justify-center gap-2"
          >
            <Camera className="w-4 h-4" />
            Quét QR
          </button>
        </form>
      </section>

      {searchPerformed && (
        <section className="space-y-3">
          {matches.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 text-center text-slate-500">
              Không tìm thấy lịch hẹn nào hôm nay khớp với <strong className="text-slate-700">{query}</strong>.
            </div>
          ) : (
            matches.map((appt) => (
              <PatientResultCard
                key={appt.id}
                appt={appt}
                isCheckingIn={isCheckingIn === appt.id}
                onCheckIn={() => handleCheckIn(appt)}
                onPrintTicket={() => handlePrintTicket(appt)}
                printLabel={t('print.ticket')}
              />
            ))
          )}
        </section>
      )}

      <section className="bg-white rounded-2xl border border-slate-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 gap-3 flex-wrap">
          <h3 className="font-bold">
            Lịch hôm nay{' '}
            <span className="text-slate-400 font-normal">— {todayList.length} lịch hẹn</span>
          </h3>
          <div className="flex gap-1 text-xs flex-wrap">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={cn(
                  'px-3 py-1.5 rounded-lg transition-colors',
                  filter === f.key
                    ? 'bg-slate-900 text-white'
                    : 'hover:bg-slate-100 text-slate-600',
                )}
              >
                {f.label}
                <span className="ml-1 text-[10px] opacity-70">({counts[f.key]})</span>
              </button>
            ))}
          </div>
        </div>

        {today.isLoading ? (
          <div className="p-10 flex items-center justify-center text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Đang tải…
          </div>
        ) : today.isError ? (
          <div className="p-6 text-center text-rose-600">
            {getApiErrorMessage(today.error, 'Không tải được danh sách lịch hôm nay.')}
          </div>
        ) : filteredList.length === 0 ? (
          <div className="p-10 text-center text-slate-500">Chưa có lịch hẹn nào trong nhóm này.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="text-left px-5 py-3">Giờ</th>
                  <th className="text-left py-3">Bệnh nhân</th>
                  <th className="text-left py-3">Bác sĩ</th>
                  <th className="text-left py-3">STT</th>
                  <th className="text-left py-3">Trạng thái</th>
                  <th className="py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredList.map((appt) => (
                  <tr key={appt.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono font-bold tabular-nums">
                      {format(new Date(appt.scheduled_datetime), 'HH:mm')}
                    </td>
                    <td className="py-3">{appt.patient_name}</td>
                    <td className="py-3 text-slate-600">{appt.doctor_name}</td>
                    <td className="py-3 font-mono">{appt.queue_number ?? '—'}</td>
                    <td className="py-3">
                      <span className={cn('inline-flex items-center px-2 py-1 rounded-md text-xs font-semibold', statusBadgeClasses(appt))}>
                        {statusLabel(appt)}
                      </span>
                    </td>
                    <td className="text-right pr-5 py-3">
                      {bucketFor(appt) === 'waiting' ? (
                        <button
                          onClick={() => handleCheckIn(appt)}
                          disabled={isCheckingIn === appt.id}
                          className="text-emerald-600 hover:text-emerald-700 text-xs font-semibold disabled:opacity-50"
                        >
                          {isCheckingIn === appt.id ? 'Đang…' : 'Check-in'}
                        </button>
                      ) : (
                        <span className="text-slate-300 text-xs">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {scannerOpen && (
        <QrScannerModal
          onClose={() => setScannerOpen(false)}
          onResult={handleScanResult}
        />
      )}

      {/* Print-only ticket — hidden on screen, only rendered into the print pane.
        * Driven by the `printingTicket` state set above and `printWithSize('ticket')`. */}
      {printingTicket && (
        <div className="hidden print:block">
          <QueueTicket
            clinic={{
              name: clinic?.name ?? 'Phòng khám Kim Thanh',
              address: clinic?.address ?? '',
              hotline: clinic?.hotline ?? '',
            }}
            ticket={{
              number: printingTicket.queueNumber,
              date: format(new Date(), 'dd/MM/yyyy'),
              time: format(new Date(), 'HH:mm'),
              counter: printingTicket.appointment.doctor_name
                ? `BS. ${printingTicket.appointment.doctor_name}`
                : undefined,
            }}
            patient={{ name: printingTicket.patientName }}
          />
        </div>
      )}
    </main>
  )
}

interface PatientResultCardProps {
  appt: AppointmentCheckinLookup
  isCheckingIn: boolean
  onCheckIn: () => void
  onPrintTicket: () => void
  printLabel: string
}

function PatientResultCard({
  appt,
  isCheckingIn,
  onCheckIn,
  onPrintTicket,
  printLabel,
}: PatientResultCardProps) {
  const alreadyCheckedIn = appt.check_in_time !== null || appt.status === 'in_progress' || appt.status === 'completed'
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="w-14 h-14 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center text-lg font-bold flex-shrink-0">
          {initialsFor(appt.patient_name)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-bold text-slate-900 truncate">
            {appt.patient_name}{' '}
            <span className="text-xs text-slate-500 font-normal">· {appt.patient_code}</span>
          </div>
          <div className="text-sm text-slate-500 truncate">
            {appt.doctor_name} · {format(new Date(appt.scheduled_datetime), 'HH:mm')}
            {appt.doctor_specialization ? ` · ${appt.doctor_specialization}` : ''}
          </div>
          <div className="mt-1 flex flex-wrap gap-2">
            <span className={cn('inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold', statusBadgeClasses(appt))}>
              {statusLabel(appt)}
            </span>
            {!appt.is_paid && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-100 text-amber-700">
                Chưa thanh toán
              </span>
            )}
            {appt.queue_type === 'PRIORITY' && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-purple-100 text-purple-700">
                Ưu tiên
              </span>
            )}
            {appt.queue_number && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 font-mono">
                {appt.queue_number}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <button
            onClick={onCheckIn}
            disabled={isCheckingIn || alreadyCheckedIn}
            className={cn(
              'px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-colors',
              alreadyCheckedIn
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : 'bg-green-600 hover:bg-green-700 text-white disabled:opacity-60',
            )}
          >
            {isCheckingIn ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
            {alreadyCheckedIn ? 'Đã check-in' : 'Check-in'}
          </button>
          {appt.queue_number && (
            <button
              onClick={onPrintTicket}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-300 hover:border-slate-500 text-slate-700 flex items-center justify-center gap-1.5"
              title={printLabel}
            >
              <Printer className="w-3.5 h-3.5" />
              {printLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

interface QrScannerModalProps {
  onClose: () => void
  onResult: (value: string) => void
}

interface DetectorLike {
  detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]>
}

function QrScannerModal({ onClose, onResult }: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [supported, setSupported] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    let stream: MediaStream | null = null
    let raf = 0

    async function start() {
      const w = window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => DetectorLike }
      if (!w.BarcodeDetector) {
        setSupported(false)
        return
      }
      setSupported(true)
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        const video = videoRef.current
        if (!video) return
        video.srcObject = stream
        await video.play()
        const detector = new w.BarcodeDetector({ formats: ['qr_code'] })

        const tick = async () => {
          if (cancelled || !videoRef.current) return
          try {
            const codes = await detector.detect(videoRef.current)
            if (codes.length > 0 && codes[0].rawValue) {
              onResult(codes[0].rawValue)
              return
            }
          } catch {
            // transient detect errors are fine, keep polling
          }
          raf = window.requestAnimationFrame(tick)
        }
        raf = window.requestAnimationFrame(tick)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Không thể mở camera.')
      }
    }

    start()
    return () => {
      cancelled = true
      if (raf) window.cancelAnimationFrame(raf)
      if (stream) stream.getTracks().forEach((t) => t.stop())
    }
  }, [onResult])

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200">
          <h3 className="font-bold">Quét mã QR check-in</h3>
          <button onClick={onClose} className="p-1 text-slate-500 hover:text-slate-700" aria-label="Đóng">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4">
          {supported === false ? (
            <div className="text-sm text-slate-600 space-y-2">
              <p>
                Trình duyệt này chưa hỗ trợ <code className="bg-slate-100 px-1 rounded">BarcodeDetector</code>.
                Vui lòng dùng Chrome/Edge mới hoặc nhập tay mã đặt lịch.
              </p>
            </div>
          ) : error ? (
            <div className="text-sm text-rose-600">{error}</div>
          ) : (
            <>
              <video ref={videoRef} muted playsInline className="w-full rounded-xl bg-black aspect-square object-cover" />
              <p className="mt-3 text-xs text-slate-500 text-center">
                Đưa mã QR vào khung hình. Sẽ tự bắt được khi rõ nét.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
