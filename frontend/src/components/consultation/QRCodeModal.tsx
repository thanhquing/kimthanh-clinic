'use client'

import React from 'react'
import { QRCodeSVG } from 'qrcode.react'

interface QRCodeModalProps {
  isOpen: boolean
  onClose: () => void
  url: string
}

export default function QRCodeModal({ isOpen, onClose, url }: QRCodeModalProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="flex justify-between items-center p-6 border-b border-slate-100">
          <h2 className="text-xl font-bold text-slate-800">Chia sẻ lên TV</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="p-8 flex flex-col items-center">
          <div className="bg-white p-4 rounded-xl shadow-inner border-2 border-slate-100">
            <QRCodeSVG value={url} size={200} level="H" includeMargin={true} />
          </div>
          <p className="mt-6 text-center text-slate-600 font-medium">
            Sử dụng iPad hoặc điện thoại quét mã QR này để hiển thị màn hình số chờ lên Smart TV.
          </p>
          <div className="mt-6 w-full p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-500 break-all text-center">
            {url}
          </div>
        </div>
        <div className="p-4 border-t border-slate-100 flex justify-end">
          <button onClick={onClose} className="px-6 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-xl transition-colors">
            Đóng
          </button>
        </div>
      </div>
    </div>
  )
}
