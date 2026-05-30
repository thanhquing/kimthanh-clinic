'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/hooks/use-auth'
import { authAPI } from '@/lib/api'
import { getApiErrorMessage } from '@/lib/api-error'

export default function ProfileSettingsPage() {
  const { user, checkAuth } = useAuth()

  const [email, setEmail] = useState(user?.email ?? '')
  const [savingProfile, setSavingProfile] = useState(false)

  const [currentPwd, setCurrentPwd] = useState('')
  const [newPwd, setNewPwd] = useState('')
  const [confirmPwd, setConfirmPwd] = useState('')
  const [savingPwd, setSavingPwd] = useState(false)

  if (!user) return null

  const initials = (user.username ?? '?').charAt(0).toUpperCase()

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (email === user.email) {
      toast('Không có thay đổi')
      return
    }
    setSavingProfile(true)
    try {
      await authAPI.updateMe({ email })
      await checkAuth()
      toast.success('Đã cập nhật profile')
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Cập nhật thất bại'))
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPwd.length < 8) {
      toast.error('Mật khẩu mới phải ≥ 8 ký tự')
      return
    }
    if (newPwd !== confirmPwd) {
      toast.error('Mật khẩu xác nhận không khớp')
      return
    }
    setSavingPwd(true)
    try {
      await authAPI.changePassword({ current_password: currentPwd, new_password: newPwd })
      toast.success('Đã đổi mật khẩu')
      setCurrentPwd(''); setNewPwd(''); setConfirmPwd('')
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Đổi mật khẩu thất bại'))
    } finally {
      setSavingPwd(false)
    }
  }

  return (
    <>
      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-1">Profile</h2>
        <p className="text-sm text-slate-500 mb-5">Cập nhật thông tin cá nhân</p>
      </div>

      <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 max-w-2xl">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 grid place-items-center text-white text-xl font-bold">
            {initials}
          </div>
          <div className="text-xs text-slate-500">
            Ảnh đại diện đang dùng chữ cái đầu tên — tải lên ảnh sẽ có ở phiên bản sau.
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          <label className="block">
            <span className="text-xs text-slate-500">Username</span>
            <Input disabled value={user.username ?? ''} className="mt-1 bg-slate-50 cursor-not-allowed" />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">Email</span>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@phongkham.vn" className="mt-1" />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">Role</span>
            <Input disabled value={user.role ?? ''} className="mt-1 bg-slate-50 cursor-not-allowed capitalize" />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500">User ID</span>
            <Input disabled value={String(user.id)} className="mt-1 bg-slate-50 cursor-not-allowed font-mono" />
          </label>
        </div>
        <Button type="submit" disabled={savingProfile} className="bg-blue-600 hover:bg-blue-700 text-white">
          {savingProfile ? 'Đang lưu…' : 'Lưu thay đổi'}
        </Button>
      </form>

      <form onSubmit={handleChangePassword} className="bg-white rounded-2xl border border-slate-200 p-6 mt-4 max-w-2xl space-y-3">
        <h3 className="font-bold text-gray-900">Đổi mật khẩu</h3>
        <Input type="password" value={currentPwd} onChange={(e) => setCurrentPwd(e.target.value)} placeholder="Mật khẩu hiện tại" autoComplete="current-password" />
        <Input type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} placeholder="Mật khẩu mới (≥8 ký tự)" autoComplete="new-password" />
        <Input type="password" value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} placeholder="Nhập lại mật khẩu mới" autoComplete="new-password" />
        <Button type="submit" disabled={savingPwd || !currentPwd || !newPwd || !confirmPwd} className="bg-slate-900 hover:bg-slate-700 text-white">
          {savingPwd ? 'Đang cập nhật…' : 'Cập nhật mật khẩu'}
        </Button>
      </form>
    </>
  )
}
