'use client'

import React, { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { queueAPI } from '@/lib/api'
import { useQueueWebSocket } from '@/hooks/use-queue-websocket'
import QRCodeModal from '@/components/consultation/QRCodeModal'
import { QueuePatient } from '@/types/api'
import { format } from 'date-fns'

export default function ConsultationPage() {
  const queryClient = useQueryClient()
  const doctorId = '1' // Hardcoded for demo, normally from auth context
  useQueueWebSocket(doctorId)
  
  const [isQRModalOpen, setIsQRModalOpen] = useState(false)
  const [selectedPatient, setSelectedPatient] = useState<QueuePatient | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['room-display', doctorId],
    queryFn: () => queueAPI.getRoomDisplay(doctorId),
    refetchOnWindowFocus: false,
  })

  const callNextMutation = useMutation({
    mutationFn: () => queueAPI.callNext(doctorId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['room-display', doctorId] })
      setSelectedPatient(null)
    }
  })

  const noShowMutation = useMutation({
    mutationFn: (appointmentId: string) => queueAPI.noShow(appointmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['room-display', doctorId] })
    }
  })

  const handleOpenDisplay = () => {
    window.open(`/display/${doctorId}`, '_blank')
  }

  const getDisplayUrl = () => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/display/${doctorId}`
    }
    return ''
  }

  if (isLoading) return <div className="p-8">Đang tải dữ liệu phòng khám...</div>

  const { current_patient, waiting_patients } = data || {}
  const displayPatient = selectedPatient || current_patient

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] p-6 bg-slate-50 gap-6">
      {/* Header */}
      <div className="flex justify-between items-center bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Không gian khám bệnh</h1>
          <p className="text-slate-500">Quản lý hàng đợi và hồ sơ bệnh nhân</p>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={() => setIsQRModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 font-medium rounded-lg hover:bg-slate-200 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
            </svg>
            Chia sẻ màn hình
          </button>
          <button 
            onClick={handleOpenDisplay}
            className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 font-medium rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
              <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
            </svg>
            Mở xem trước
          </button>
        </div>
      </div>

      <div className="flex flex-1 gap-6 min-h-0">
        {/* Left Panel: Active/Selected Patient EHR */}
        <div className="flex-[0.6] flex flex-col bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          {displayPatient ? (
            <div className="flex flex-col h-full">
              <div className={`p-6 text-white ${displayPatient.appointment_id === current_patient?.appointment_id ? 'bg-blue-600' : 'bg-slate-700'}`}>
                <div className="flex justify-between items-start mb-4">
                  <span className="px-3 py-1 bg-white/20 rounded-full text-sm font-medium">
                    {displayPatient.appointment_id === current_patient?.appointment_id ? 'ĐANG KHÁM' : 'ĐANG CHỜ'}
                  </span>
                  <span className="text-xl font-bold">{displayPatient.queue_number || '--'}</span>
                </div>
                <h2 className="text-3xl font-bold mb-2">{displayPatient.patient_name}</h2>
                <div className="flex gap-4 text-blue-100 text-sm">
                  <span>Giới tính: {displayPatient.gender === 'male' ? 'Nam' : displayPatient.gender === 'female' ? 'Nữ' : 'Khác'}</span>
                  <span>|</span>
                  <span>DOB: {displayPatient.date_of_birth ? format(new Date(displayPatient.date_of_birth), 'dd/MM/yyyy') : '--'}</span>
                  <span>|</span>
                  <span>Nhóm máu: {displayPatient.blood_group || '--'}</span>
                </div>
              </div>

              <div className="p-6 flex-1 overflow-y-auto space-y-6">
                <div>
                  <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3">Lý do khám / Triệu chứng</h3>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <p className="text-slate-800 font-medium">{displayPatient.reason || 'Chưa cung cấp'}</p>
                    {displayPatient.symptoms && (
                      <p className="text-slate-600 mt-2 text-sm">{displayPatient.symptoms}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3">Tiền sử bệnh</h3>
                    <div className="bg-orange-50 p-4 rounded-xl border border-orange-100 text-orange-800 min-h-[100px]">
                      {displayPatient.medical_history || 'Không ghi nhận'}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3">Dị ứng</h3>
                    <div className="bg-red-50 p-4 rounded-xl border border-red-100 text-red-800 min-h-[100px]">
                      {displayPatient.allergies || 'Không ghi nhận'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Bar */}
              {displayPatient.appointment_id === current_patient?.appointment_id && (
                <div className="p-4 border-t border-slate-100 bg-slate-50 flex gap-4">
                  <button 
                    onClick={() => callNextMutation.mutate()}
                    disabled={callNextMutation.isPending}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-sm transition-colors disabled:opacity-50"
                  >
                    {callNextMutation.isPending ? 'Đang xử lý...' : 'Hoàn tất & Gọi người tiếp theo'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-20 w-20 mb-4 opacity-20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <p className="text-lg font-medium">Chưa có bệnh nhân nào đang khám</p>
            </div>
          )}
        </div>

        {/* Right Panel: Waiting List */}
        <div className="flex-[0.4] bg-white rounded-2xl shadow-sm border border-slate-100 flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
            <h2 className="font-bold text-slate-800">Danh sách chờ ({waiting_patients?.length || 0})</h2>
            {waiting_patients?.length > 0 && (
              <button 
                onClick={() => {
                  if(!current_patient) callNextMutation.mutate()
                }}
                className="text-sm px-3 py-1 bg-green-100 text-green-700 rounded-lg font-medium hover:bg-green-200"
              >
                Gọi người đầu tiên
              </button>
            )}
          </div>
          
          <div className="flex-1 overflow-y-auto p-2">
            {waiting_patients?.length > 0 ? (
              <div className="space-y-2">
                {waiting_patients.map((patient: QueuePatient) => (
                  <div 
                    key={patient.appointment_id}
                    onClick={() => setSelectedPatient(patient)}
                    className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                      selectedPatient?.appointment_id === patient.appointment_id 
                        ? 'border-blue-400 bg-blue-50' 
                        : 'border-slate-100 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-bold text-slate-800 text-lg">{patient.queue_number || '--'}</span>
                      {patient.queue_type === 'PRIORITY' && (
                        <span className="text-[10px] px-2 py-0.5 bg-red-100 text-red-600 font-bold rounded">ƯU TIÊN</span>
                      )}
                    </div>
                    <div className="font-medium text-slate-700 mb-2">{patient.patient_name}</div>
                    <div className="flex gap-2">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation()
                          if(confirm('Bệnh nhân không có mặt?')) noShowMutation.mutate(patient.appointment_id)
                        }}
                        className="text-xs px-2 py-1 bg-slate-100 text-slate-600 rounded hover:bg-slate-200"
                      >
                        Bỏ qua (No show)
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-slate-400">Không có người chờ</div>
            )}
          </div>
        </div>
      </div>

      <QRCodeModal 
        isOpen={isQRModalOpen} 
        onClose={() => setIsQRModalOpen(false)} 
        url={getDisplayUrl()} 
      />
    </div>
  )
}
