'use client'

import React, { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { queueAPI } from '@/lib/api'
import { useQueueWebSocket } from '@/hooks/use-queue-websocket'
import { QRCodeSVG } from 'qrcode.react'
import { motion, AnimatePresence } from 'framer-motion'
import { format } from 'date-fns'

export default function RoomDisplayPage() {
  const params = useParams()
  const doctorId = params.doctorId as string
  const queryClient = useQueryClient()
  useQueueWebSocket(doctorId)

  // Current time clock
  const [time, setTime] = useState(new Date())
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  // Fetch initial queue data (No more polling!)
  const { data, isLoading, isError } = useQuery({
    queryKey: ['room-display', doctorId],
    queryFn: () => queueAPI.getRoomDisplay(doctorId),
    refetchOnWindowFocus: false, // Don't refetch on window focus since WS handles it
  })

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-6">
          <div className="h-24 w-24 animate-spin rounded-full border-8 border-blue-600 border-t-transparent" />
          <p className="text-4xl font-bold text-slate-800">Đang tải dữ liệu...</p>
        </div>
      </div>
    )
  }

  if (isError || !data) {
    return (
      <div className="flex h-screen items-center justify-center bg-white">
        <div className="rounded-3xl bg-red-50 p-12 border-4 border-red-500 text-center shadow-2xl">
          <h2 className="text-5xl font-extrabold text-red-700 mb-6">Lỗi kết nối</h2>
          <p className="text-3xl font-semibold text-slate-800">Không thể tải dữ liệu hàng đợi.<br />Vui lòng kiểm tra lại mạng.</p>
        </div>
      </div>
    )
  }

  const { doctor_name, current_patient, waiting_patients } = data

  return (
    <div className="flex h-screen flex-col bg-slate-50 overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between bg-blue-700 px-10 py-6 border-b-[8px] border-amber-400 shadow-lg shrink-0">
        <div className="flex items-center gap-6">
          <div className="h-20 w-20 rounded-2xl bg-white flex items-center justify-center shadow-inner">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-blue-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path>
              <circle cx="12" cy="7" r="4"></circle>
            </svg>
          </div>
          <div>
            <h1 className="text-[2.75rem] leading-none font-black text-white uppercase tracking-tight mb-2">{doctor_name}</h1>
            <p className="text-blue-100 text-2xl font-bold uppercase tracking-widest">Phòng khám chuyên khoa</p>
          </div>
        </div>
        <div className="text-right bg-blue-800/50 px-8 py-3 rounded-2xl border-2 border-blue-600">
          <div className="text-6xl font-black text-white tracking-tight">
            {format(time, 'HH:mm')}
          </div>
          <div className="text-blue-200 text-2xl font-bold uppercase tracking-widest mt-1">
            {format(time, 'dd/MM/yyyy')}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex flex-1 p-8 gap-8 overflow-hidden">
        {/* Left Panel: Current Patient */}
        <div className="flex-[0.5] flex flex-col">
          <div className="bg-amber-400 py-4 px-8 rounded-t-3xl border-x-4 border-t-4 border-amber-500 flex items-center justify-center gap-4 shadow-md">
            <div className="h-6 w-6 rounded-full bg-red-600 animate-pulse border-2 border-white shadow-sm" />
            <h2 className="text-4xl font-black text-amber-900 uppercase tracking-widest">ĐANG KHÁM</h2>
          </div>

          <div className="flex-1 bg-white border-x-4 border-b-4 border-amber-500 rounded-b-3xl p-8 flex flex-col items-center justify-center text-center relative shadow-2xl overflow-hidden">
            <AnimatePresence mode="wait">
              {current_patient ? (
                <motion.div
                  key={current_patient.appointment_id}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 20 }}
                  className="flex flex-col items-center w-full"
                >
                  <p className="text-slate-500 text-4xl font-bold uppercase tracking-widest mb-6">Số Thứ Tự</p>
                  <div className="text-[13rem] leading-none font-black text-blue-700 mb-8 drop-shadow-md">
                    {current_patient.queue_number || '---'}
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full mb-8" />
                  <div className="text-[3.5rem] leading-tight font-black text-slate-800 uppercase px-4">
                    {current_patient.patient_name}
                  </div>
                  {current_patient.queue_type === 'PRIORITY' && (
                    <div className="mt-10 px-8 py-3 rounded-2xl bg-red-100 text-red-700 border-4 border-red-500 text-4xl font-black uppercase tracking-widest inline-flex items-center gap-4 shadow-sm">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                      ƯU TIÊN
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-slate-400 flex flex-col items-center"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-40 w-40 mb-10 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-5xl font-bold">Đang chờ bệnh nhân</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right Panel: Waiting List */}
        <div className="flex-[0.5] flex flex-col">
          <div className="bg-blue-100 py-4 px-8 rounded-t-3xl border-x-4 border-t-4 border-blue-200 flex items-center justify-between shadow-sm">
            <h2 className="text-3xl font-black text-blue-900 uppercase tracking-widest flex items-center gap-4">
              <div className="h-4 w-4 rounded-full bg-blue-600" />
              Chuẩn bị vào
            </h2>
            <span className="text-blue-900 text-2xl font-bold bg-blue-200 px-6 py-2 rounded-xl">
              Chờ: {waiting_patients.length}
            </span>
          </div>

          <div className="flex-1 bg-white border-x-4 border-b-4 border-blue-200 rounded-b-3xl overflow-hidden flex flex-col shadow-lg">
            {/* Table Header */}
            <div className="grid grid-cols-[140px_1fr_160px] gap-6 px-8 py-6 bg-slate-100 border-b-4 border-slate-200 text-slate-600 font-black uppercase tracking-widest text-2xl">
              <div>STT</div>
              <div>Họ tên</div>
              <div className="text-right">Loại</div>
            </div>

            {/* Table Body */}
            <div className="flex-1 overflow-hidden flex flex-col">
              <AnimatePresence>
                {waiting_patients.length > 0 ? (
                  waiting_patients.slice(0, 8).map((patient: any, index: number) => (
                    <motion.div
                      key={patient.appointment_id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ delay: index * 0.05 }}
                      className={`grid grid-cols-[130px_1fr_160px] gap-6 px-8 py-5 border-b-2 border-slate-100 items-center ${index % 2 === 0 ? 'bg-white' : 'bg-slate-50'
                        }`}
                    >
                      <div className="text-[2.75rem] leading-none font-black text-blue-700">
                        {patient.queue_number || '--'}
                      </div>
                      <div className="text-[2.25rem] leading-tight font-extrabold text-slate-800 truncate uppercase">
                        {patient.patient_name}
                      </div>
                      <div className="text-right">
                        {patient.queue_type === 'PRIORITY' ? (
                          <span className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-red-100 text-red-700 border-2 border-red-200 text-xl font-black tracking-widest shadow-sm">
                            ƯU TIÊN
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-slate-200 text-slate-600 text-xl font-black tracking-widest shadow-sm">
                            THƯỜNG
                          </span>
                        )}
                      </div>
                    </motion.div>
                  ))
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-slate-400 py-20">
                    <p className="text-3xl font-bold">Không có người chờ</p>
                  </div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </main>

      {/* Footer Info */}
      <footer className="bg-slate-800 py-4 px-8 flex items-center justify-between shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)] shrink-0">
        <div className="flex-[0.6] text-center">
          <p className="text-white text-3xl font-bold tracking-wide">
            VUI LÒNG LẮNG NGHE ĐỌC TÊN HOẶC THEO DÕI MÀN HÌNH NÀY ĐỂ VÀO KHÁM
          </p>
        </div>
        <div className="flex-[0.2] flex justify-end items-center gap-4">
          <div className="text-right">
            <p className="text-blue-200 text-sm font-bold uppercase tracking-widest mb-1">Quét mã để theo dõi</p>
            <p className="text-white text-xs opacity-70">Xem trực tiếp trên điện thoại</p>
          </div>
          <div className="bg-white p-1.5 rounded-xl">
            {typeof window !== 'undefined' && (
              <QRCodeSVG value={window.location.href} size={64} level="L" />
            )}
          </div>
        </div>
      </footer>
    </div>
  )
}
