'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { useAuth } from '@/hooks/use-auth'
import { useClinicSettings, useUpdateClinicSettings } from '@/hooks/use-settings'
import type { WorkingHourDay } from '@/lib/api'
import { ROLES } from '@/lib/permissions'

const DAYS_VN = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật']

const EMPTY_DAY: WorkingHourDay = { open: true, start: '07:00', end: '17:00' }

function normalizeWorkingHours(arr: WorkingHourDay[] | undefined): WorkingHourDay[] {
  const out: WorkingHourDay[] = []
  for (let i = 0; i < 7; i++) {
    const src = arr?.[i]
    out.push(src ? { open: !!src.open, start: src.start || '07:00', end: src.end || '17:00' } : { ...EMPTY_DAY })
  }
  return out
}

export default function ClinicSettingsPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === ROLES.ADMIN
  const { data, isPending } = useClinicSettings()
  const updateMut = useUpdateClinicSettings()

  const [form, setForm] = useState({
    name: '',
    hotline: '',
    address: '',
    working_hours: normalizeWorkingHours([]),
    slot_duration_minutes: 30,
    queue_prefix: 'KT',
    marquee_text: '',
    vietqr_bank_id: '',
    vietqr_account_number: '',
    vietqr_account_name: '',
  })

  useEffect(() => {
    if (data) {
      setForm({
        name: data.name,
        hotline: data.hotline,
        address: data.address,
        working_hours: normalizeWorkingHours(data.working_hours),
        slot_duration_minutes: data.slot_duration_minutes,
        queue_prefix: data.queue_prefix,
        marquee_text: data.marquee_text,
        vietqr_bank_id: data.vietqr_bank_id,
        vietqr_account_number: data.vietqr_account_number,
        vietqr_account_name: data.vietqr_account_name,
      })
    }
  }, [data])

  if (isPending) {
    return <div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div>
  }

  const setDay = (i: number, patch: Partial<WorkingHourDay>) => {
    setForm((f) => {
      const next = [...f.working_hours]
      next[i] = { ...next[i], ...patch }
      return { ...f, working_hours: next }
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // Validate working hours
    for (let i = 0; i < 7; i++) {
      const d = form.working_hours[i]
      if (d.open && d.end <= d.start) {
        toast.error(`${DAYS_VN[i]}: giờ kết thúc phải sau giờ mở cửa`)
        return
      }
    }
    try {
      await updateMut.mutateAsync(form)
      toast.success('Đã lưu thông tin phòng khám')
    } catch {
      // hook already toasts
    }
  }

  return (
    <>
      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-1">Thông tin phòng khám</h2>
        <p className="text-sm text-slate-500 mb-5">Hiển thị trên hoá đơn, TV display, và mã VietQR khi đặt lịch</p>
      </div>

      {!isAdmin && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 max-w-3xl text-sm">
          ℹ️ Chỉ admin mới được chỉnh sửa. Bạn đang xem chế độ read-only.
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 max-w-3xl space-y-4 text-sm">
        <fieldset disabled={!isAdmin || updateMut.isPending} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-slate-500">Tên phòng khám</span>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1" />
            </label>
            <label className="block">
              <span className="text-xs text-slate-500">Hotline</span>
              <Input value={form.hotline} onChange={(e) => setForm({ ...form, hotline: e.target.value })} className="mt-1" />
            </label>
            <label className="block md:col-span-2">
              <span className="text-xs text-slate-500">Địa chỉ</span>
              <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="mt-1" />
            </label>
          </div>

          <div>
            <div className="text-xs text-slate-500 mb-2">Giờ làm việc theo thứ</div>
            <div className="space-y-1.5">
              {form.working_hours.map((day, i) => (
                <div key={i} className="flex items-center gap-2">
                  <label className="flex items-center gap-2 w-28">
                    <input
                      type="checkbox"
                      className="accent-blue-600 w-4 h-4"
                      checked={day.open}
                      onChange={(e) => setDay(i, { open: e.target.checked })}
                    />
                    {DAYS_VN[i]}
                  </label>
                  <input
                    type="time"
                    value={day.start}
                    disabled={!day.open}
                    onChange={(e) => setDay(i, { start: e.target.value })}
                    className="border border-slate-300 rounded px-2 py-1 disabled:bg-slate-50 disabled:text-slate-400"
                  />
                  <span className="text-slate-400">–</span>
                  <input
                    type="time"
                    value={day.end}
                    disabled={!day.open}
                    onChange={(e) => setDay(i, { end: e.target.value })}
                    className="border border-slate-300 rounded px-2 py-1 disabled:bg-slate-50 disabled:text-slate-400"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="block">
              <span className="text-xs text-slate-500">Slot duration (phút)</span>
              <Input
                type="number"
                min={5}
                max={240}
                value={form.slot_duration_minutes}
                onChange={(e) => setForm({ ...form, slot_duration_minutes: Number(e.target.value) })}
                className="mt-1"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-500">Queue prefix</span>
              <Input value={form.queue_prefix} onChange={(e) => setForm({ ...form, queue_prefix: e.target.value })} className="mt-1" />
            </label>
          </div>

          <div>
            <span className="text-xs text-slate-500">Text marquee TV display</span>
            <Textarea
              value={form.marquee_text}
              onChange={(e) => setForm({ ...form, marquee_text: e.target.value })}
              rows={2}
              className="mt-1"
            />
            <p className="text-xs text-slate-400 mt-1">Sẽ chạy ngang ở footer màn hình TV phòng chờ.</p>
          </div>

          <fieldset className="border border-slate-200 rounded-xl p-4 space-y-3">
            <legend className="text-xs font-semibold text-slate-600 px-2">VietQR — tài khoản nhận thanh toán</legend>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="block">
                <span className="text-xs text-slate-500">Mã ngân hàng (BIN/code VietQR)</span>
                <Input value={form.vietqr_bank_id} onChange={(e) => setForm({ ...form, vietqr_bank_id: e.target.value })} placeholder="VD: MB, VCB, BIDV" className="mt-1" />
              </label>
              <label className="block">
                <span className="text-xs text-slate-500">Số tài khoản</span>
                <Input value={form.vietqr_account_number} onChange={(e) => setForm({ ...form, vietqr_account_number: e.target.value })} className="mt-1 font-mono" />
              </label>
              <label className="block">
                <span className="text-xs text-slate-500">Tên chủ TK</span>
                <Input value={form.vietqr_account_name} onChange={(e) => setForm({ ...form, vietqr_account_name: e.target.value })} placeholder="Tên không dấu, viết HOA" className="mt-1 uppercase" />
              </label>
            </div>
            <p className="text-xs text-slate-400">Áp dụng cho cả pre-pay booking (TASK-UI-03) và VietQR hoá đơn (TASK-UI-15).</p>
          </fieldset>

          <div>
            <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white">
              {updateMut.isPending ? 'Đang lưu…' : 'Lưu'}
            </Button>
          </div>
        </fieldset>
      </form>
    </>
  )
}
