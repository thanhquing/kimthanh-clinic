'use client'

import { useEffect, useState } from 'react'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Plus, KeyRound, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal, ConfirmDialog } from '@/components/ui/modal'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { useAuth } from '@/hooks/use-auth'
import { authAPI } from '@/lib/api'
import { getApiErrorMessage } from '@/lib/api-error'
import type { User as GeneratedUser } from '@/types/api'
import { ROLES } from '@/lib/permissions'

// Clinic-role options for the user-create/edit dropdown (super_owner is a platform
// role, not created from clinic user management). Values reference the central ROLES.
const ROLE_OPTIONS: { value: string; label: string }[] = [
  { value: ROLES.ADMIN, label: 'Admin' },
  { value: ROLES.DOCTOR, label: 'Bác sĩ' },
  { value: ROLES.NURSE, label: 'Y tá' },
  { value: ROLES.RECEPTIONIST, label: 'Lễ tân' },
  { value: ROLES.STAFF, label: 'Nhân viên' },
]

const ROLE_LABEL: Record<string, string> = Object.fromEntries(ROLE_OPTIONS.map((r) => [r.value, r.label]))

export default function UsersSettingsPage() {
  const { user: me } = useAuth()
  const isAdmin = me?.role === ROLES.ADMIN
  const qc = useQueryClient()

  const { data: users = [], isPending } = useQuery<GeneratedUser[]>({
    queryKey: ['auth', 'users', 'all'],
    queryFn: () => authAPI.listUsers({ limit: 200 }),
    enabled: isAdmin,
    retry: false,
  })

  const [showAdd, setShowAdd] = useState(false)
  const [editing, setEditing] = useState<GeneratedUser | null>(null)
  const [resetting, setResetting] = useState<GeneratedUser | null>(null)
  const [deleting, setDeleting] = useState<GeneratedUser | null>(null)

  const invalidate = () => qc.invalidateQueries({ queryKey: ['auth', 'users', 'all'] })

  if (!isAdmin) {
    return (
      <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-6 max-w-2xl text-sm">
        ⚠️ Chỉ admin được quản lý người dùng.
      </div>
    )
  }

  if (isPending) {
    return <div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div>
  }

  return (
    <>
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-xl font-bold text-gray-900 mb-1">Người dùng</h2>
          <p className="text-sm text-slate-500 mb-5">Phân quyền hệ thống</p>
        </div>
        <Button onClick={() => setShowAdd(true)} className="bg-blue-600 hover:bg-blue-700 text-white gap-2">
          <Plus className="w-4 h-4" />Thêm user
        </Button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
            <tr>
              <th className="text-left px-5 py-3">User</th>
              <th className="text-left">Email</th>
              <th className="text-left">Role</th>
              <th className="text-left">Trạng thái</th>
              <th className="text-right pr-5">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.length === 0 ? (
              <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-400">Không có người dùng</td></tr>
            ) : users.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50">
                <td className="px-5 py-3 font-medium text-gray-900">{u.username}</td>
                <td className="text-slate-600">{u.email}</td>
                <td>
                  <span className="inline-flex px-2 py-0.5 rounded-md text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                    {ROLE_LABEL[u.role] ?? u.role}
                  </span>
                </td>
                <td>
                  {u.is_active ? (
                    <span className="inline-flex px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">Active</span>
                  ) : (
                    <span className="inline-flex px-2 py-0.5 rounded-md text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">Inactive</span>
                  )}
                </td>
                <td className="text-right pr-5">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => setEditing(u)} className="w-8 h-8 grid place-items-center rounded-md text-slate-500 hover:bg-amber-50 hover:text-amber-600" title="Sửa">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => setResetting(u)} className="w-8 h-8 grid place-items-center rounded-md text-slate-500 hover:bg-blue-50 hover:text-blue-600" title="Reset password">
                      <KeyRound className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleting(u)}
                      disabled={u.id === me?.id}
                      className="w-8 h-8 grid place-items-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 disabled:cursor-not-allowed"
                      title={u.id === me?.id ? 'Không thể xoá chính mình' : 'Xoá'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <AddUserModal open={showAdd} onClose={() => setShowAdd(false)} onCreated={invalidate} />
      <EditUserModal user={editing} onClose={() => setEditing(null)} onSaved={invalidate} />
      <ResetPasswordModal user={resetting} onClose={() => setResetting(null)} />
      <DeleteUserDialog user={deleting} onClose={() => setDeleting(null)} onDeleted={invalidate} />
    </>
  )
}

// ── Sub-modals ──────────────────────────────────────────────────────────

function AddUserModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ username: '', email: '', password: '', role: 'staff' })
  const mut = useMutation({
    mutationFn: () => authAPI.createUser(form),
    onSuccess: () => { toast.success('Đã thêm user'); onCreated(); onClose(); setForm({ username: '', email: '', password: '', role: 'staff' }) },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Thêm user thất bại')),
  })
  return (
    <Modal open={open} onClose={onClose} title="Thêm user mới" size="md">
      <form onSubmit={(e) => { e.preventDefault(); mut.mutate() }} className="space-y-3 text-sm">
        <label className="block">
          <span className="text-xs text-slate-500">Username</span>
          <Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required minLength={3} className="mt-1" />
        </label>
        <label className="block">
          <span className="text-xs text-slate-500">Email</span>
          <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required className="mt-1" />
        </label>
        <label className="block">
          <span className="text-xs text-slate-500">Mật khẩu (≥ 8 ký tự)</span>
          <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} className="mt-1" />
        </label>
        <label className="block">
          <span className="text-xs text-slate-500">Role</span>
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 bg-white">
            {ROLE_OPTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={mut.isPending}>Huỷ</Button>
          <Button type="submit" disabled={mut.isPending} className="bg-blue-600 hover:bg-blue-700 text-white">
            {mut.isPending ? 'Đang tạo…' : 'Tạo user'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function EditUserModal({ user, onClose, onSaved }: { user: GeneratedUser | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ username: '', email: '', role: 'staff', is_active: true })
  useEffect(() => {
    if (user) setForm({ username: user.username, email: user.email, role: user.role, is_active: user.is_active })
  }, [user])

  const mut = useMutation({
    mutationFn: () => user ? authAPI.updateUser(user.id, form) : Promise.reject('no user'),
    onSuccess: () => { toast.success('Đã cập nhật user'); onSaved(); onClose() },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Cập nhật thất bại')),
  })

  return (
    <Modal open={!!user} onClose={onClose} title={user ? `Sửa: ${user.username}` : ''} size="md">
      <form onSubmit={(e) => { e.preventDefault(); mut.mutate() }} className="space-y-3 text-sm">
        <label className="block">
          <span className="text-xs text-slate-500">Username</span>
          <Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required minLength={3} className="mt-1" />
        </label>
        <label className="block">
          <span className="text-xs text-slate-500">Email</span>
          <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required className="mt-1" />
        </label>
        <label className="block">
          <span className="text-xs text-slate-500">Role</span>
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 bg-white">
            {ROLE_OPTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="accent-blue-600 w-4 h-4" />
          <span>Active (cho phép đăng nhập)</span>
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={mut.isPending}>Huỷ</Button>
          <Button type="submit" disabled={mut.isPending} className="bg-blue-600 hover:bg-blue-700 text-white">
            {mut.isPending ? 'Đang lưu…' : 'Lưu'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function ResetPasswordModal({ user, onClose }: { user: GeneratedUser | null; onClose: () => void }) {
  const [pwd, setPwd] = useState('')
  useEffect(() => { setPwd('') }, [user])

  const mut = useMutation({
    mutationFn: () => user ? authAPI.adminResetPassword(user.id, { new_password: pwd }) : Promise.reject('no user'),
    onSuccess: () => { toast.success('Đã reset mật khẩu'); onClose() },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Reset thất bại')),
  })

  return (
    <Modal open={!!user} onClose={onClose} title={user ? `Reset mật khẩu: ${user.username}` : ''} size="sm">
      <form onSubmit={(e) => { e.preventDefault(); mut.mutate() }} className="space-y-3 text-sm">
        <p className="text-slate-600">User sẽ phải đăng nhập lại bằng mật khẩu mới này. Gửi qua kênh an toàn (Zalo/SMS/giấy).</p>
        <Input type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} placeholder="Mật khẩu mới (≥ 8 ký tự)" required minLength={8} autoComplete="new-password" />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={mut.isPending}>Huỷ</Button>
          <Button type="submit" disabled={mut.isPending || pwd.length < 8} className="bg-blue-600 hover:bg-blue-700 text-white">
            {mut.isPending ? 'Đang reset…' : 'Đặt mật khẩu'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function DeleteUserDialog({ user, onClose, onDeleted }: { user: GeneratedUser | null; onClose: () => void; onDeleted: () => void }) {
  const mut = useMutation({
    mutationFn: () => user ? authAPI.deleteUser(user.id) : Promise.reject('no user'),
    onSuccess: () => { toast.success('Đã xoá user'); onDeleted(); onClose() },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Xoá thất bại')),
  })
  return (
    <ConfirmDialog
      open={!!user}
      onClose={onClose}
      onConfirm={() => mut.mutate()}
      title="Xoá người dùng?"
      message={user ? <>Bạn có chắc muốn xoá user <b>{user.username}</b>? Audit log sẽ vẫn còn nhưng user không đăng nhập được nữa.</> : null}
      confirmText="Xoá"
      variant="danger"
      loading={mut.isPending}
    />
  )
}
