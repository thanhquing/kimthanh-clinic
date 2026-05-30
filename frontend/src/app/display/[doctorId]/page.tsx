'use client'

import React, { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { queueAPI, settingsAPI, type ClinicSettings } from '@/lib/api'
import { useQueueWebSocket } from '@/hooks/use-queue-websocket'
import { QRCodeSVG } from 'qrcode.react'
import { motion, AnimatePresence } from 'framer-motion'
import { format } from 'date-fns'
import { vi } from 'date-fns/locale'

const DEFAULT_MARQUEE =
  '📢 VUI LÒNG LẮNG NGHE GỌI TÊN VÀ CHUẨN BỊ HỒ SƠ Y TẾ  ·  Khi đến lượt, vui lòng vào phòng khám  ·  Mọi thắc mắc liên hệ quầy lễ tân  ·  '

export default function RoomDisplayPage() {
  const params = useParams()
  const doctorId = params.doctorId as string
  useQueueWebSocket(doctorId)

  const [time, setTime] = useState(new Date())
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const { data, isLoading, isError } = useQuery({
    queryKey: ['room-display', doctorId],
    queryFn: () => queueAPI.getRoomDisplay(doctorId),
    refetchOnWindowFocus: false,
  })

  // Marquee text + clinic name from settings (falls back silently if not logged in / no permission)
  const { data: clinic } = useQuery<ClinicSettings>({
    queryKey: ['settings', 'clinic', 'tv-display'],
    queryFn: () => settingsAPI.getClinic(),
    retry: false,
    staleTime: 5 * 60_000,
  })
  const marqueeText = clinic?.marquee_text?.trim() || DEFAULT_MARQUEE

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-900">
        <div className="flex flex-col items-center gap-6">
          <div className="h-20 w-20 animate-spin rounded-full border-8 border-blue-500 border-t-transparent" />
          <p className="text-3xl font-bold text-slate-300">Đang tải dữ liệu…</p>
        </div>
      </div>
    )
  }

  if (isError || !data) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-900">
        <div className="rounded-3xl bg-red-900/40 p-12 border-2 border-red-700 text-center">
          <h2 className="text-4xl font-extrabold text-red-400 mb-4">Lỗi kết nối</h2>
          <p className="text-2xl text-slate-300">Không thể tải dữ liệu hàng đợi.</p>
        </div>
      </div>
    )
  }

  const { doctor_name, current_patient, waiting_patients } = data

  return (
    <div className="h-screen flex flex-col bg-slate-900 text-white overflow-hidden">
      {/* Header */}
      <header className="h-[12vh] px-10 flex items-center justify-between border-b-2 border-slate-700 shrink-0 bg-slate-950">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-blue-600 grid place-items-center font-extrabold text-3xl shrink-0">
            K
          </div>
          <div>
            <div className="text-4xl font-extrabold tracking-tight">BS. {doctor_name}</div>
            <div className="text-lg text-slate-300 font-medium">Phòng khám chuyên khoa</div>
          </div>
        </div>
        <div className="text-right">
          <div className="font-mono text-6xl font-extrabold tabular-nums leading-none">
            {format(time, 'HH:mm:ss')}
          </div>
          <div className="text-lg text-slate-300 font-semibold mt-1">
            {format(time, 'EEEE, dd/MM/yyyy', { locale: vi }).replace(/^\w/, (c) => c.toUpperCase())}
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 grid grid-cols-5 gap-6 p-6 overflow-hidden">
        {/* Current patient — 3 cols */}
        <section className="col-span-3 bg-slate-800 rounded-3xl p-10 flex flex-col items-center justify-center text-center border-2 border-slate-700">
          <AnimatePresence mode="wait">
            {current_patient ? (
              <motion.div
                key={current_patient.appointment_id}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.05 }}
                transition={{ type: 'spring', stiffness: 200, damping: 22 }}
                className="flex flex-col items-center w-full"
              >
                <div className="text-2xl uppercase tracking-[0.4em] text-amber-300 font-bold">
                  ● Đang khám
                </div>
                <div className="font-mono text-[16rem] leading-none font-black text-white tracking-tight mt-4">
                  {current_patient.queue_number || '---'}
                </div>
                <div className="text-7xl font-black mt-6 uppercase tracking-wide text-white">
                  {current_patient.patient_name}
                </div>
                {current_patient.queue_type === 'PRIORITY' && (
                  <div className="mt-8 px-8 py-4 rounded-2xl bg-amber-400 text-amber-950 font-black text-3xl uppercase tracking-widest shadow-lg">
                    ⚡ ƯU TIÊN
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center text-slate-400"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-40 w-40 mb-8 opacity-60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-5xl font-bold">Đang chờ bệnh nhân</p>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Waiting list — 2 cols */}
        <section className="col-span-2 bg-slate-800 rounded-3xl p-6 border-2 border-slate-700 flex flex-col">
          <div className="flex items-center justify-between mb-5 px-2">
            <h2 className="text-3xl font-extrabold uppercase tracking-wide">Chuẩn bị vào</h2>
            <span className="text-xl font-bold text-blue-300 bg-blue-900/60 px-4 py-1.5 rounded-xl border border-blue-700">
              {waiting_patients.length} người chờ
            </span>
          </div>
          <ul className="space-y-3 flex-1 overflow-hidden">
            <AnimatePresence>
              {waiting_patients.length > 0 ? (
                waiting_patients.slice(0, 6).map((patient: any, index: number) => {
                  const isPriority = patient.queue_type === 'PRIORITY'
                  return (
                    <motion.li
                      key={patient.appointment_id}
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -16 }}
                      transition={{ delay: index * 0.04 }}
                      className={`flex items-center gap-4 px-5 py-4 rounded-xl ${
                        isPriority
                          ? 'bg-amber-400 text-amber-950 border-2 border-amber-500 shadow-md'
                          : 'bg-slate-700 text-white border-2 border-slate-600'
                      }`}
                    >
                      <div className={`font-mono text-3xl font-black w-28 ${isPriority ? 'text-amber-900' : 'text-blue-300'}`}>
                        {patient.queue_number || '--'}
                      </div>
                      <div className={`flex-1 text-2xl font-extrabold uppercase truncate ${isPriority ? 'text-amber-950' : 'text-white'}`}>
                        {patient.patient_name}
                      </div>
                      <div className={`text-sm font-black uppercase tracking-widest px-3 py-1.5 rounded-lg ${
                        isPriority ? 'bg-amber-950 text-amber-300' : 'bg-slate-900 text-slate-300'
                      }`}>
                        {isPriority ? '⚡ Ưu tiên' : 'Thường'}
                      </div>
                    </motion.li>
                  )
                })
              ) : (
                <li className="flex items-center justify-center h-32 text-slate-400">
                  <p className="text-2xl font-bold">Không có người chờ</p>
                </li>
              )}
            </AnimatePresence>
          </ul>
        </section>
      </main>

      {/* Footer — marquee + QR + live dot */}
      <footer className="h-[12vh] border-t-2 border-slate-700 flex items-center px-8 gap-6 shrink-0 bg-slate-950">
        <span className="text-sm font-bold text-green-400 flex items-center gap-2 bg-green-950/60 px-3 py-1.5 rounded-full border border-green-700 shrink-0">
          <span className="pulse-dot" />
          LIVE
        </span>
        <div className="flex-1 overflow-hidden">
          <span className="marquee text-3xl font-bold text-amber-200">
            {marqueeText}
          </span>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <div className="text-base font-bold text-white leading-tight">Quét để theo dõi</div>
            <div className="text-xs text-slate-400 leading-tight mt-0.5">Xem hàng đợi<br />trên điện thoại</div>
          </div>
          <div className="bg-white p-2 rounded-xl">
            {typeof window !== 'undefined' && (
              <QRCodeSVG value={window.location.href} size={72} level="L" />
            )}
          </div>
        </div>
      </footer>
    </div>
  )
}
