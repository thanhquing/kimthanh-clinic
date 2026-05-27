'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { leadsAPI } from '@/lib/api'

type FormState = {
  name: string
  phone: string
  email: string
  message: string
}

const initial: FormState = { name: '', phone: '', email: '', message: '' }

export function ContactForm() {
  const [values, setValues] = useState<FormState>(initial)
  const [submitting, setSubmitting] = useState(false)

  const onChange = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }))

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!values.name.trim() || !values.phone.trim()) {
      toast.error('Vui lòng nhập họ tên và số điện thoại')
      return
    }
    setSubmitting(true)
    try {
      await leadsAPI.create({ ...values, source: 'landing' })
      toast.success('Cảm ơn bạn! Chúng tôi sẽ liên hệ trong 24h.')
      setValues(initial)
    } catch (err: any) {
      const detail = err?.response?.data?.detail
      toast.error(typeof detail === 'string' ? detail : 'Gửi thất bại. Vui lòng thử lại hoặc gọi hotline.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-sm">
      <div className="grid md:grid-cols-2 gap-4">
        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1.5">
            Họ và tên <span className="text-red-600">*</span>
          </span>
          <input
            value={values.name}
            onChange={onChange('name')}
            required
            placeholder="Nguyễn Văn A"
            className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </label>
        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1.5">
            Số điện thoại <span className="text-red-600">*</span>
          </span>
          <input
            value={values.phone}
            onChange={onChange('phone')}
            required
            type="tel"
            placeholder="0901 234 567"
            className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </label>
      </div>
      <label className="block mt-4">
        <span className="block text-sm font-medium text-slate-700 mb-1.5">Email</span>
        <input
          value={values.email}
          onChange={onChange('email')}
          type="email"
          placeholder="email@phongkham.vn"
          className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
        />
      </label>
      <label className="block mt-4">
        <span className="block text-sm font-medium text-slate-700 mb-1.5">Quy mô phòng khám / nhu cầu</span>
        <textarea
          value={values.message}
          onChange={onChange('message')}
          rows={3}
          placeholder="Phòng khám 2 bác sĩ, cần hệ thống đặt lịch online…"
          className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 resize-y"
        />
      </label>
      <button
        type="submit"
        disabled={submitting}
        className="mt-5 w-full md:w-auto bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white px-6 py-3 rounded-lg font-semibold text-sm shadow-lg shadow-blue-600/20"
      >
        {submitting ? 'Đang gửi…' : 'Đăng ký nhận tư vấn miễn phí'}
      </button>
      <p className="mt-3 text-xs text-slate-500">
        Bằng việc gửi, bạn đồng ý với <a href="#" className="text-blue-600 hover:underline">Điều khoản</a> và{' '}
        <a href="#" className="text-blue-600 hover:underline">Chính sách bảo mật</a> của KimThanh.
      </p>
    </form>
  )
}
