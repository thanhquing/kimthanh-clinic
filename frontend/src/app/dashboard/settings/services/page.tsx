'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Modal, ConfirmDialog } from '@/components/ui/modal'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { useAuth } from '@/hooks/use-auth'
import {
  useServices, useCreateService, useUpdateService, useDeleteService,
} from '@/hooks/use-settings'
import { getApiErrorMessage } from '@/lib/api-error'
import type { Service } from '@/lib/api'
import { ROLES } from '@/lib/permissions'

function formatVND(amount: number) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(amount)
}

export default function ServicesSettingsPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === ROLES.ADMIN

  const { data: services = [], isPending } = useServices()
  const [showAdd, setShowAdd] = useState(false)
  const [editing, setEditing] = useState<Service | null>(null)
  const [deleting, setDeleting] = useState<Service | null>(null)

  if (isPending) {
    return <div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div>
  }

  return (
    <>
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-xl font-bold text-gray-900 mb-1">Catalog dịch vụ</h2>
          <p className="text-sm text-slate-500 mb-5">Dùng cho dropdown khi thêm line item hoá đơn</p>
        </div>
        {isAdmin && (
          <Button onClick={() => setShowAdd(true)} className="bg-blue-600 hover:bg-blue-700 text-white gap-2">
            <Plus className="w-4 h-4" />Thêm dịch vụ
          </Button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
            <tr>
              <th className="text-left px-5 py-3">Tên</th>
              <th className="text-left">Mô tả</th>
              <th className="text-right">Giá</th>
              <th className="text-left pl-4">Trạng thái</th>
              {isAdmin && <th className="text-right pr-5">Thao tác</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {services.length === 0 ? (
              <tr><td colSpan={isAdmin ? 5 : 4} className="px-5 py-10 text-center text-slate-400">Chưa có dịch vụ nào</td></tr>
            ) : services.map((s) => (
              <tr key={s.id} className={`hover:bg-slate-50 ${!s.is_active ? 'opacity-60' : ''}`}>
                <td className="px-5 py-3 font-medium text-gray-900">{s.name}</td>
                <td className="text-slate-500 max-w-md truncate">{s.description || '—'}</td>
                <td className="text-right font-bold text-blue-700">{formatVND(s.price)}</td>
                <td className="pl-4">
                  {s.is_active ? (
                    <span className="inline-flex px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">Active</span>
                  ) : (
                    <span className="inline-flex px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">Inactive</span>
                  )}
                </td>
                {isAdmin && (
                  <td className="text-right pr-5">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => setEditing(s)} className="w-8 h-8 grid place-items-center rounded-md text-slate-500 hover:bg-amber-50 hover:text-amber-600" title="Sửa">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleting(s)}
                        disabled={!s.is_active}
                        className="w-8 h-8 grid place-items-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 disabled:cursor-not-allowed"
                        title={s.is_active ? 'Vô hiệu hoá' : 'Đã vô hiệu hoá'}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isAdmin && (
        <>
          <ServiceFormModal
            open={showAdd}
            onClose={() => setShowAdd(false)}
            mode="create"
          />
          <ServiceFormModal
            open={!!editing}
            onClose={() => setEditing(null)}
            mode="edit"
            initial={editing}
          />
          <DeleteServiceDialog service={deleting} onClose={() => setDeleting(null)} />
        </>
      )}
    </>
  )
}

function ServiceFormModal({
  open, onClose, mode, initial,
}: {
  open: boolean
  onClose: () => void
  mode: 'create' | 'edit'
  initial?: Service | null
}) {
  const createMut = useCreateService()
  const updateMut = useUpdateService()
  const [form, setForm] = useState({ name: '', description: '', price: 0, is_active: true })

  useEffect(() => {
    if (mode === 'edit' && initial) {
      setForm({ name: initial.name, description: initial.description ?? '', price: initial.price, is_active: initial.is_active })
    } else if (mode === 'create' && open) {
      setForm({ name: '', description: '', price: 0, is_active: true })
    }
  }, [mode, initial, open])

  const isPending = createMut.isPending || updateMut.isPending

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (mode === 'create') {
        await createMut.mutateAsync(form)
        toast.success('Đã thêm dịch vụ')
      } else if (initial) {
        await updateMut.mutateAsync({ id: initial.id, data: form })
        toast.success('Đã cập nhật dịch vụ')
      }
      onClose()
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Lưu thất bại'))
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={mode === 'create' ? 'Thêm dịch vụ' : `Sửa: ${initial?.name ?? ''}`} size="md">
      <form onSubmit={handleSubmit} className="space-y-3 text-sm">
        <label className="block">
          <span className="text-xs text-slate-500">Tên dịch vụ</span>
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={1} className="mt-1" />
        </label>
        <label className="block">
          <span className="text-xs text-slate-500">Mô tả (tuỳ chọn)</span>
          <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} className="mt-1" />
        </label>
        <label className="block">
          <span className="text-xs text-slate-500">Giá (VNĐ)</span>
          <Input type="number" min={0} step={1000} value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} required className="mt-1" />
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="accent-blue-600 w-4 h-4" />
          <span>Hiện trong dropdown hoá đơn</span>
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>Huỷ</Button>
          <Button type="submit" disabled={isPending} className="bg-blue-600 hover:bg-blue-700 text-white">
            {isPending ? 'Đang lưu…' : (mode === 'create' ? 'Tạo dịch vụ' : 'Lưu')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function DeleteServiceDialog({ service, onClose }: { service: Service | null; onClose: () => void }) {
  const mut = useDeleteService()
  return (
    <ConfirmDialog
      open={!!service}
      onClose={onClose}
      onConfirm={async () => {
        if (!service) return
        try {
          await mut.mutateAsync(service.id)
          toast.success('Đã vô hiệu hoá dịch vụ')
          onClose()
        } catch (err) {
          toast.error(getApiErrorMessage(err, 'Thao tác thất bại'))
        }
      }}
      title="Vô hiệu hoá dịch vụ?"
      message={service ? <>Dịch vụ <b>{service.name}</b> sẽ không xuất hiện trong dropdown hoá đơn mới. Hoá đơn cũ vẫn giữ tham chiếu.</> : null}
      confirmText="Vô hiệu hoá"
      variant="danger"
      loading={mut.isPending}
    />
  )
}
