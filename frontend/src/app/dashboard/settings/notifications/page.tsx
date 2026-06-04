'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { useAuth } from '@/hooks/use-auth'
import { useNotificationConfig, useUpdateNotificationConfig } from '@/hooks/use-settings'
import { ROLES } from '@/lib/permissions'

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${checked ? 'bg-blue-600' : 'bg-slate-300'}`}
      aria-pressed={checked}
    >
      <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  )
}

export default function NotificationsSettingsPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === ROLES.ADMIN
  const { data, isPending, isError } = useNotificationConfig(isAdmin)
  const updateMut = useUpdateNotificationConfig()

  const [form, setForm] = useState({
    sms_enabled: false,
    sms_provider: '',
    sms_api_key: '', // empty = no change
    sms_sender_name: '',
    sms_template_appointment: '',

    zalo_enabled: false,
    zalo_oa_id: '',
    zalo_access_token: '',
    zalo_template_appointment: '',

    email_enabled: false,
    email_template_appointment_subject: '',
    email_template_appointment_body: '',
  })

  useEffect(() => {
    if (data) {
      setForm({
        sms_enabled: data.sms_enabled,
        sms_provider: data.sms_provider ?? '',
        sms_api_key: '',
        sms_sender_name: data.sms_sender_name ?? '',
        sms_template_appointment: data.sms_template_appointment,
        zalo_enabled: data.zalo_enabled,
        zalo_oa_id: data.zalo_oa_id ?? '',
        zalo_access_token: '',
        zalo_template_appointment: data.zalo_template_appointment,
        email_enabled: data.email_enabled,
        email_template_appointment_subject: data.email_template_appointment_subject,
        email_template_appointment_body: data.email_template_appointment_body,
      })
    }
  }, [data])

  if (!isAdmin) {
    return (
      <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-6 max-w-2xl text-sm">
        ⚠️ Chỉ admin được cấu hình notifications.
      </div>
    )
  }

  if (isPending) {
    return <div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div>
  }

  if (isError || !data) {
    return <div className="text-sm text-rose-600">Không tải được cấu hình. Vui lòng thử lại.</div>
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // Don't send empty api_key (keeps existing). Send only fields that user might want to update.
    const payload = { ...form }
    if (!payload.sms_api_key) delete (payload as { sms_api_key?: string }).sms_api_key
    if (!payload.zalo_access_token) delete (payload as { zalo_access_token?: string }).zalo_access_token
    try {
      await updateMut.mutateAsync(payload)
      toast.success('Đã lưu cấu hình notifications')
      setForm((f) => ({ ...f, sms_api_key: '', zalo_access_token: '' }))
    } catch {
      // hook toasts
    }
  }

  return (
    <>
      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-1">Thông báo</h2>
        <p className="text-sm text-slate-500 mb-5">Cấu hình nhắc lịch SMS / Zalo / Email</p>
      </div>

      <div className="flex items-start gap-2 text-xs bg-blue-50 border border-blue-200 text-blue-800 rounded-xl px-4 py-3 max-w-2xl">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <div>
          <p className="font-semibold">MVP — chưa kết nối provider thật</p>
          <p className="mt-0.5">
            Toggle on/off + API key + template được lưu DB nhưng <b>chưa gửi tin nhắn</b>. Khi tích hợp eSMS/Stringee/Zalo,
            chỉ thay đổi 1 chỗ trong code (`backend/core/notifications.py`) — config này sẽ được dùng tự động.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 max-w-2xl space-y-6 text-sm">
        {/* SMS */}
        <section className="space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <div className="font-semibold text-gray-900">SMS reminder</div>
              <div className="text-xs text-slate-500">Gửi SMS xác nhận lúc đặt lịch và nhắc trước 24h / 1h</div>
            </div>
            <Toggle checked={form.sms_enabled} onChange={(v) => setForm({ ...form, sms_enabled: v })} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-slate-500">Provider</span>
              <select value={form.sms_provider} onChange={(e) => setForm({ ...form, sms_provider: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 bg-white">
                <option value="">— Chưa chọn —</option>
                <option value="esms">eSMS.vn</option>
                <option value="stringee">Stringee</option>
                <option value="manual">Manual (test)</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs text-slate-500">Sender name (brandname)</span>
              <Input value={form.sms_sender_name} onChange={(e) => setForm({ ...form, sms_sender_name: e.target.value })} placeholder="KIMTHANH" className="mt-1" />
            </label>
          </div>
          <label className="block">
            <span className="text-xs text-slate-500">
              API Key {data.sms_api_key_masked && <span className="ml-2 text-emerald-700">(hiện đã có: <span className="font-mono">{data.sms_api_key_masked}</span>)</span>}
            </span>
            <Input type="password" value={form.sms_api_key} onChange={(e) => setForm({ ...form, sms_api_key: e.target.value })} placeholder={data.sms_api_key_masked ? '••••••••• (để trống = giữ nguyên)' : 'sk_live_…'} className="mt-1 font-mono text-xs" autoComplete="new-password" />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">Mẫu SMS nhắc lịch</span>
            <Textarea value={form.sms_template_appointment} onChange={(e) => setForm({ ...form, sms_template_appointment: e.target.value })} rows={3} className="mt-1 text-xs" />
            <p className="text-xs text-slate-400 mt-1">Hỗ trợ: <code>{'{{patient_name}}'}</code>, <code>{'{{doctor}}'}</code>, <code>{'{{date}}'}</code>, <code>{'{{time}}'}</code>, <code>{'{{clinic_name}}'}</code></p>
          </label>
        </section>

        {/* Zalo */}
        <section className="space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <div className="font-semibold text-gray-900">Zalo OA</div>
              <div className="text-xs text-slate-500">Gửi tin nhắn qua tài khoản Zalo Official Account</div>
            </div>
            <Toggle checked={form.zalo_enabled} onChange={(v) => setForm({ ...form, zalo_enabled: v })} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-slate-500">OA ID</span>
              <Input value={form.zalo_oa_id} onChange={(e) => setForm({ ...form, zalo_oa_id: e.target.value })} placeholder="oa_xxxxx" className="mt-1 font-mono" />
            </label>
            <label className="block">
              <span className="text-xs text-slate-500">
                Access token {data.zalo_access_token_masked && <span className="ml-2 text-emerald-700">(hiện đã có: <span className="font-mono">{data.zalo_access_token_masked}</span>)</span>}
              </span>
              <Input type="password" value={form.zalo_access_token} onChange={(e) => setForm({ ...form, zalo_access_token: e.target.value })} placeholder={data.zalo_access_token_masked ? '••••••••• (để trống = giữ nguyên)' : 'Bearer …'} className="mt-1 font-mono text-xs" autoComplete="new-password" />
            </label>
          </div>
          <label className="block">
            <span className="text-xs text-slate-500">Mẫu nhắc Zalo</span>
            <Textarea value={form.zalo_template_appointment} onChange={(e) => setForm({ ...form, zalo_template_appointment: e.target.value })} rows={3} className="mt-1 text-xs" />
          </label>
        </section>

        {/* Email */}
        <section className="space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <div className="font-semibold text-gray-900">Email confirm</div>
              <div className="text-xs text-slate-500">Gửi email xác nhận khi đặt lịch (SMTP đã cấu hình trong .env)</div>
            </div>
            <Toggle checked={form.email_enabled} onChange={(v) => setForm({ ...form, email_enabled: v })} />
          </div>
          <label className="block">
            <span className="text-xs text-slate-500">Tiêu đề email</span>
            <Input value={form.email_template_appointment_subject} onChange={(e) => setForm({ ...form, email_template_appointment_subject: e.target.value })} className="mt-1" />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">Nội dung email</span>
            <Textarea value={form.email_template_appointment_body} onChange={(e) => setForm({ ...form, email_template_appointment_body: e.target.value })} rows={6} className="mt-1 text-xs" />
          </label>
        </section>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <Button type="submit" disabled={updateMut.isPending} className="bg-blue-600 hover:bg-blue-700 text-white">
            {updateMut.isPending ? 'Đang lưu…' : 'Lưu cấu hình'}
          </Button>
        </div>
      </form>
    </>
  )
}
