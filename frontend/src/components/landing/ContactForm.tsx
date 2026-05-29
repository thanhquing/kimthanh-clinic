'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { leadsAPI } from '@/lib/api'

const contactSchema = z.object({
  name: z.string().min(1, 'Vui lòng nhập họ và tên'),
  phone: z.string().min(10, 'Số điện thoại không hợp lệ'),
  email: z.string().email('Email không hợp lệ').or(z.literal('')).optional(),
  message: z.string().optional(),
})

type ContactFormData = z.infer<typeof contactSchema>

export function ContactForm() {
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: '', phone: '', email: '', message: '' },
  })

  const onSubmit = handleSubmit(async (data) => {
    try {
      await leadsAPI.create({ ...data, source: 'landing' })
      toast.success('Cảm ơn bạn! Chúng tôi sẽ liên hệ trong 24h.')
      reset()
    } catch (err: any) {
      const detail = err?.response?.data?.detail
      toast.error(typeof detail === 'string' ? detail : 'Gửi thất bại. Vui lòng thử lại hoặc gọi hotline.')
    }
  })

  return (
    <form onSubmit={onSubmit} className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-sm">
      <div className="grid md:grid-cols-2 gap-4">
        <Input
          label="Họ và tên *"
          placeholder="Nguyễn Văn A"
          error={errors.name?.message}
          disabled={isSubmitting}
          {...register('name')}
        />
        <Input
          label="Số điện thoại *"
          type="tel"
          placeholder="0901 234 567"
          error={errors.phone?.message}
          disabled={isSubmitting}
          {...register('phone')}
        />
      </div>
      <div className="mt-4">
        <Input
          label="Email"
          type="email"
          placeholder="email@phongkham.vn"
          error={errors.email?.message}
          disabled={isSubmitting}
          {...register('email')}
        />
      </div>
      <div className="mt-4">
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          Quy mô phòng khám / nhu cầu
        </label>
        <textarea
          rows={3}
          placeholder="Phòng khám 2 bác sĩ, cần hệ thống đặt lịch online…"
          disabled={isSubmitting}
          className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 resize-y placeholder:text-slate-400 transition-[border-color,box-shadow] duration-150"
          {...register('message')}
        />
      </div>
      <div className="mt-5">
        <Button
          type="submit"
          variant="primary"
          loading={isSubmitting}
        >
          {isSubmitting ? 'Đang gửi…' : 'Đăng ký nhận tư vấn miễn phí'}
        </Button>
      </div>
      <p className="mt-3 text-xs text-slate-500">
        Bằng việc gửi, bạn đồng ý với{' '}
        <a href="#" className="text-blue-600 hover:underline">Điều khoản</a> và{' '}
        <a href="#" className="text-blue-600 hover:underline">Chính sách bảo mật</a> của KimThanh.
      </p>
    </form>
  )
}
