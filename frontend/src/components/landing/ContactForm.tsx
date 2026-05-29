'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { TurnstileWidget } from '@/components/ui/turnstile-widget'
import { useTurnstile } from '@/hooks/use-turnstile'
import { leadsAPI } from '@/lib/api'
import { getApiErrorMessage } from '@/lib/api-error'

const contactSchema = z.object({
  name: z.string().min(1, 'Vui lòng nhập họ và tên'),
  phone: z.string().min(10, 'Số điện thoại không hợp lệ'),
  email: z.string().email('Email không hợp lệ').or(z.literal('')).optional(),
  message: z.string().optional(),
})

type ContactFormData = z.infer<typeof contactSchema>

export function ContactForm() {
  const { token: turnstileToken, widgetProps: turnstileProps, reset: resetTurnstile } = useTurnstile()
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: '', phone: '', email: '', message: '' },
  })

  const onSubmit = handleSubmit(async (data) => {
    try {
      await leadsAPI.create({ ...data, source: 'landing' }, turnstileToken ?? undefined)
      toast.success('Cảm ơn bạn! Chúng tôi sẽ liên hệ trong 24h.')
      reset()
      resetTurnstile()
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Gửi thất bại. Vui lòng thử lại hoặc gọi hotline.'))
      resetTurnstile()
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
        <Textarea
          label="Quy mô phòng khám / nhu cầu"
          rows={3}
          placeholder="Phòng khám 2 bác sĩ, cần hệ thống đặt lịch online…"
          disabled={isSubmitting}
          {...register('message')}
        />
      </div>
      <p className="mt-3 text-xs text-slate-500 text-center">
        Bằng việc gửi, bạn đồng ý với{' '}
        <a href="#" className="text-blue-600 hover:underline">Điều khoản</a> và{' '}
        <a href="#" className="text-blue-600 hover:underline">Chính sách bảo mật</a> của KimThanh.
      </p>
      <div className="mt-3 text-center">
        <Button
          type="submit"
          variant="primary"
          loading={isSubmitting}
          disabled={!turnstileToken}
        >
          {isSubmitting ? 'Đang gửi…' : 'Đăng ký nhận tư vấn miễn phí'}
        </Button>
      </div>
      <div className="mt-4">
        <TurnstileWidget {...turnstileProps} />
      </div>
    </form>
  )
}
