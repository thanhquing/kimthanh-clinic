'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, Monitor, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'

import { Modal, ConfirmDialog } from '@/components/ui/modal'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import DoctorForm from '@/components/forms/DoctorForm'

import { useCreateDoctor, useDeleteDoctor, useDoctorList, useUpdateDoctor } from '@/hooks/use-doctors'
import { useLanguage } from '@/hooks/use-language'
import { getApiErrorMessage } from '@/lib/api-error'
import { ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { Can } from '@/components/auth/Can'
import { PERMISSIONS } from '@/lib/permissions'
import type { Doctor, DoctorCreate, DoctorUpdate } from '@/types/api'

function fmtVND(n?: number | null): string {
  if (typeof n !== 'number') return '—'
  return new Intl.NumberFormat('vi-VN').format(n) + ' ₫'
}

function initialsFor(d: Doctor): string {
  const a = (d.last_name || '').trim().charAt(0)
  const b = (d.first_name || '').trim().charAt(0)
  return (a + b).toUpperCase() || '?'
}

export default function DoctorsPage() {
  const router = useRouter()
  const { t } = useLanguage()

  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [editing, setEditing] = useState<Doctor | null>(null)
  const [confirmDel, setConfirmDel] = useState<Doctor | null>(null)

  const { data: doctors = [], isPending } = useDoctorList()
  const createDoctor = useCreateDoctor()
  const updateDoctor = useUpdateDoctor()
  const deleteDoctor = useDeleteDoctor()

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return doctors
    return doctors.filter((d) =>
      [d.first_name, d.last_name, d.specialization, d.email, d.phone, d.license_number]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    )
  }, [doctors, search])

  const specCount = useMemo(() => new Set(doctors.map((d) => d.specialization).filter(Boolean)).size, [doctors])

  const handleCreate = async (data: DoctorCreate | DoctorUpdate) => {
    try {
      await createDoctor.mutateAsync(data as DoctorCreate)
      setAddOpen(false)
      toast.success(t('doctors.createSuccess'))
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('doctors.createFailed')))
    }
  }

  const handleUpdate = async (data: DoctorCreate | DoctorUpdate) => {
    if (!editing) return
    try {
      await updateDoctor.mutateAsync({ id: editing.id, data })
      setEditing(null)
      toast.success(t('doctors.updateSuccess'))
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('doctors.updateFailed')))
    }
  }

  const handleDelete = async () => {
    if (!confirmDel) return
    try {
      await deleteDoctor.mutateAsync(confirmDel.id)
      setConfirmDel(null)
      toast.success(t('doctors.disableSuccess'))
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('doctors.disableFailed')))
    }
  }

  return (
    <main className="p-6 space-y-5 max-w-[1200px] mx-auto">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex justify-between items-center gap-3 flex-wrap">
        <div>
          <h2 className="text-xl font-bold">{t('doctors.title')}</h2>
          <p className="text-sm text-slate-500">
            {t('doctors.subtitleCount', { count: doctors.length, specs: specCount })}
          </p>
        </div>
        <Can permission={PERMISSIONS.DOCTORS_MANAGE}>
          <button
            onClick={() => setAddOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-lg font-semibold flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            {t('doctors.addNew')}
          </button>
        </Can>
      </div>

      {/* ── Search ─────────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('doctors.searchPlaceholderFull')}
            className="w-full pl-10 pr-3 py-2.5 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* ── Table ──────────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {isPending ? (
          <div className="p-10 flex items-center justify-center"><LoadingSpinner /></div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-slate-500">
            {search ? t('doctors.emptyNoMatch') : t('doctors.emptyNoData')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="text-left px-5 py-3">{t('doctors.doctor')}</th>
                  <th className="text-left">{t('doctors.specialization')}</th>
                  <th className="text-left">{t('doctors.licenseNumber')}</th>
                  <th className="text-left">{t('doctors.phone')}</th>
                  <th className="text-left">{t('doctors.fee')}</th>
                  <th className="text-left">{t('doctors.status')}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((d) => (
                  <tr
                    key={d.id}
                    className={cn('hover:bg-slate-50 transition-colors', !d.is_active && 'opacity-50')}
                  >
                    <td
                      onClick={() => router.push(`${ROUTES.DOCTORS}/${d.id}`)}
                      className="px-5 py-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
                          {initialsFor(d)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">
                            BS. {d.last_name} {d.first_name}
                          </div>
                          <div className="text-xs text-slate-500 truncate">{d.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="text-slate-900">{d.specialization}</div>
                      {d.qualification && (
                        <div className="text-xs text-slate-500 truncate">{d.qualification}</div>
                      )}
                    </td>
                    <td className="font-mono text-xs">{d.license_number}</td>
                    <td className="text-slate-600">{d.phone}</td>
                    <td className="font-bold text-blue-700">{fmtVND(d.consultation_fee)}</td>
                    <td>
                      <span
                        className={cn(
                          'inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold',
                          d.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700',
                        )}
                      >
                        {d.is_active ? t('doctors.statusActive') : t('doctors.statusInactive')}
                      </span>
                    </td>
                    <td className="text-right pr-5 py-3 whitespace-nowrap">
                      <ActionBtn
                        title={t('doctors.actionView')}
                        onClick={() => router.push(`${ROUTES.DOCTORS}/${d.id}`)}
                        hoverCls="hover:text-blue-600"
                      >
                        <Eye className="w-4 h-4" />
                      </ActionBtn>
                      <ActionBtn
                        title={t('doctors.actionDisplay')}
                        onClick={() => window.open(`/display/${d.id}`, '_blank')}
                        hoverCls="hover:text-slate-900"
                      >
                        <Monitor className="w-4 h-4" />
                      </ActionBtn>
                      <Can permission={PERMISSIONS.DOCTORS_MANAGE}>
                        <ActionBtn
                          title={t('doctors.actionEdit')}
                          onClick={() => setEditing(d)}
                          hoverCls="hover:text-amber-600"
                        >
                          <Pencil className="w-4 h-4" />
                        </ActionBtn>
                        <ActionBtn
                          title={t('doctors.actionDisable')}
                          onClick={() => setConfirmDel(d)}
                          hoverCls="hover:text-rose-600"
                          disabled={!d.is_active}
                        >
                          <Trash2 className="w-4 h-4" />
                        </ActionBtn>
                      </Can>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Add modal ──────────────────────────────────────────────────────── */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={t('doctors.addTitle')}
        subtitle={t('doctors.addSubtitle')}
        size="xl"
      >
        <DoctorForm onDoctorAdded={handleCreate} onCancel={() => setAddOpen(false)} />
      </Modal>

      {/* ── Edit modal ─────────────────────────────────────────────────────── */}
      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={
          editing
            ? t('doctors.editTitleFor', { name: `${editing.last_name} ${editing.first_name}` })
            : ''
        }
        size="xl"
      >
        {editing && (
          <DoctorForm doctor={editing} onDoctorAdded={handleUpdate} onCancel={() => setEditing(null)} />
        )}
      </Modal>

      {/* ── Confirm delete (soft-disable) ──────────────────────────────────── */}
      <ConfirmDialog
        open={confirmDel !== null}
        onClose={() => setConfirmDel(null)}
        title={t('doctors.disableTitle')}
        message={
          confirmDel
            ? t('doctors.disableMessage', { name: `${confirmDel.last_name} ${confirmDel.first_name}` })
            : ''
        }
        confirmText={t('doctors.disableConfirm')}
        variant="danger"
        loading={deleteDoctor.isPending}
        onConfirm={handleDelete}
      />
    </main>
  )
}

function ActionBtn({
  title,
  onClick,
  children,
  hoverCls,
  disabled,
}: {
  title: string
  onClick: () => void
  children: React.ReactNode
  hoverCls: string
  disabled?: boolean
}) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      title={title}
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center w-8 h-8 rounded text-slate-500 transition-colors',
        disabled ? 'opacity-40 cursor-not-allowed' : hoverCls,
      )}
    >
      {children}
    </button>
  )
}
