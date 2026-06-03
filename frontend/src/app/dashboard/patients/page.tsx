'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Users, UserPlus, Activity, AlertTriangle, Search, Eye, Pencil, Trash2, Plus } from 'lucide-react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { Modal, ConfirmDialog } from '@/components/ui/modal'
import PatientForm from '@/components/forms/PatientForm'
import { usePatientList, usePatientStats, useCreatePatient, useUpdatePatient, useDeletePatient } from '@/hooks/use-patients'
import { useLanguage } from '@/hooks/use-language'
import { getApiErrorMessage } from '@/lib/api-error'
import { Can } from '@/components/auth/Can'
import { PERMISSIONS } from '@/lib/permissions'
import type { Patient, PatientCreate, PatientUpdate } from '@/types/api'

type Gender = 'all' | 'male' | 'female'
type AgeRange = 'all' | '0-18' | '19-60' | '60+'

const PAGE_SIZE = 15

function getAge(dob?: string | null) {
  if (!dob) return 0
  return Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 60 * 60 * 1000))
}

function formatDate(d?: string | null) {
  if (!d) return '—'
  const date = new Date(d)
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`
}

function getInitials(p: Patient) {
  const f = (p.first_name || '').trim().charAt(0)
  const l = (p.last_name || '').trim().charAt(0)
  return (l + f).toUpperCase() || '?'
}

function StatCard({ icon, value, label, colorCls }: { icon: React.ReactNode; value: number | string; label: string; colorCls: string }) {
  return (
    <div className="bg-white p-4 rounded-2xl border border-slate-200 flex items-center gap-3">
      <div className={`w-10 h-10 rounded-lg grid place-items-center shrink-0 ${colorCls}`}>{icon}</div>
      <div className="min-w-0">
        <div className="text-xl font-bold text-gray-900 truncate">{value}</div>
        <div className="text-xs text-slate-500 truncate">{label}</div>
      </div>
    </div>
  )
}

export default function PatientsPage() {
  const { t } = useLanguage()
  const router = useRouter()

  const [searchTerm, setSearchTerm] = useState('')
  const [gender, setGender] = useState<Gender>('all')
  const [ageRange, setAgeRange] = useState<AgeRange>('all')
  const [hasAllergyOnly, setHasAllergyOnly] = useState(false)
  const [page, setPage] = useState(1)

  const [editing, setEditing] = useState<Patient | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [deleting, setDeleting] = useState<Patient | null>(null)

  const { data: patients = [], isPending } = usePatientList()
  const { data: stats } = usePatientStats()
  const createMut = useCreatePatient()
  const updateMut = useUpdatePatient()
  const deleteMut = useDeletePatient()

  // Client-side filter
  const filtered = useMemo(() => {
    let result = patients
    if (searchTerm) {
      const needle = searchTerm.toLowerCase()
      result = result.filter((p) => {
        const fullName = `${p.last_name} ${p.first_name}`.toLowerCase()
        return (
          fullName.includes(needle) ||
          (p.patient_id || '').toLowerCase().includes(needle) ||
          (p.phone || '').includes(searchTerm)
        )
      })
    }
    if (gender !== 'all') {
      result = result.filter((p) => p.gender === gender)
    }
    if (ageRange !== 'all') {
      result = result.filter((p) => {
        const age = getAge(p.date_of_birth)
        if (ageRange === '0-18') return age <= 18
        if (ageRange === '19-60') return age >= 19 && age <= 60
        return age > 60
      })
    }
    if (hasAllergyOnly) {
      result = result.filter((p) => p.allergies && String(p.allergies).trim().length > 0)
    }
    return result
  }, [patients, searchTerm, gender, ageRange, hasAllergyOnly])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  // Stats fallback derive from list if BE unavailable
  const kpi = {
    total: stats?.total ?? patients.length,
    new_this_week: stats?.new_this_week ?? 0,
    active: stats?.active ?? 0,
    with_allergies: stats?.with_allergies ?? patients.filter((p) => p.allergies && String(p.allergies).trim().length > 0).length,
  }

  const handleCreate = async (data: PatientCreate | PatientUpdate) => {
    try {
      await createMut.mutateAsync(data as PatientCreate)
      toast.success(t('patients.toastCreated'))
      setShowAdd(false)
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('patients.errCreate')))
    }
  }

  const handleUpdate = async (data: PatientCreate | PatientUpdate) => {
    if (!editing) return
    try {
      await updateMut.mutateAsync({ id: editing.id, data: data as PatientUpdate })
      toast.success(t('patients.toastUpdated'))
      setEditing(null)
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('patients.errUpdate')))
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    try {
      await deleteMut.mutateAsync(deleting.id)
      toast.success(t('patients.toastDeleted'))
      setDeleting(null)
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('patients.errDelete')))
    }
  }

  if (isPending) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  return (
    <div className="space-y-5 p-6">
      {/* Header */}
      <div className="flex flex-wrap gap-4 justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('patients.title')}</h1>
          <p className="text-sm text-slate-500 mt-1">{t('patients.listSubtitle')}</p>
        </div>
        <Can permission={PERMISSIONS.PATIENTS_CREATE}>
          <Button onClick={() => setShowAdd(true)} className="bg-blue-600 hover:bg-blue-700 text-white gap-2">
            <Plus className="w-4 h-4" />
            {t('patients.addNew')}
          </Button>
        </Can>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={<Users className="w-5 h-5" />} value={kpi.total.toLocaleString('vi-VN')} label={t('patients.kpiTotal')} colorCls="bg-blue-100 text-blue-600" />
        <StatCard icon={<UserPlus className="w-5 h-5" />} value={kpi.new_this_week} label={t('patients.kpiNewThisWeek')} colorCls="bg-green-100 text-green-600" />
        <StatCard icon={<Activity className="w-5 h-5" />} value={kpi.active} label={t('patients.kpiActive')} colorCls="bg-amber-100 text-amber-600" />
        <StatCard icon={<AlertTriangle className="w-5 h-5" />} value={kpi.with_allergies} label={t('patients.kpiWithAllergies')} colorCls="bg-red-100 text-red-600" />
      </div>

      {/* Filter bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-2 items-center">
        <div className="flex-1 min-w-[200px] relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <Input
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setPage(1) }}
            placeholder={t('patients.searchByNamePhone')}
            className="pl-9"
          />
        </div>
        <select
          value={gender}
          onChange={(e) => { setGender(e.target.value as Gender); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
        >
          <option value="all">{t('patients.filterAllGender')}</option>
          <option value="female">{t('patients.female')}</option>
          <option value="male">{t('patients.male')}</option>
        </select>
        <select
          value={ageRange}
          onChange={(e) => { setAgeRange(e.target.value as AgeRange); setPage(1) }}
          className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
        >
          <option value="all">{t('patients.filterAllAge')}</option>
          <option value="0-18">0-18</option>
          <option value="19-60">19-60</option>
          <option value="60+">60+</option>
        </select>
        <label className="flex items-center gap-2 text-sm px-3 py-2 cursor-pointer">
          <input
            type="checkbox"
            checked={hasAllergyOnly}
            onChange={(e) => { setHasAllergyOnly(e.target.checked); setPage(1) }}
            className="accent-blue-600 w-4 h-4"
          />
          {t('patients.filterHasAllergy')}
        </label>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
              <tr>
                <th className="text-left px-5 py-3">{t('patients.patient')}</th>
                <th className="text-left">{t('patients.ageGender')}</th>
                <th className="text-left">{t('patients.bloodType')}</th>
                <th className="text-left">{t('patients.insuranceNumber')}</th>
                <th className="text-left">{t('patients.colCreated')}</th>
                <th className="text-left">{t('patients.colAllergy')}</th>
                <th className="text-right pr-5">{t('patients.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                    {t('patients.notFound')}
                  </td>
                </tr>
              ) : paged.map((p) => {
                const hasAllergy = p.allergies && String(p.allergies).trim().length > 0
                return (
                  <tr
                    key={p.id}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                    onClick={() => router.push(`/dashboard/patients/${p.id}`)}
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white grid place-items-center text-xs font-bold shrink-0">
                          {getInitials(p)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-gray-900 truncate">{p.last_name} {p.first_name}</div>
                          <div className="text-xs text-slate-500 truncate">{p.phone}</div>
                        </div>
                      </div>
                    </td>
                    <td className="text-gray-700">
                      {getAge(p.date_of_birth)} · {p.gender === 'male' ? t('patients.male') : p.gender === 'female' ? t('patients.female') : t('patients.other')}
                    </td>
                    <td className="font-medium text-gray-700">{p.blood_group || '—'}</td>
                    <td className="text-slate-600">{p.insurance_number || '—'}</td>
                    <td className="text-slate-600">{formatDate(p.created_at)}</td>
                    <td>
                      {hasAllergy ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-red-50 text-red-700 border border-red-200">
                          <AlertTriangle className="w-3 h-3" />
                          {t('patients.allergyYes')}
                        </span>
                      ) : <span className="text-slate-400 text-xs">—</span>}
                    </td>
                    <td className="text-right pr-5">
                      <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => router.push(`/dashboard/patients/${p.id}`)}
                          className="w-8 h-8 grid place-items-center rounded-md text-slate-500 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                          title={t('common.view')}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <Can permission={PERMISSIONS.PATIENTS_UPDATE}>
                          <button
                            type="button"
                            onClick={() => setEditing(p)}
                            className="w-8 h-8 grid place-items-center rounded-md text-slate-500 hover:bg-amber-50 hover:text-amber-600 transition-colors"
                            title={t('common.edit')}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        </Can>
                        <Can permission={PERMISSIONS.PATIENTS_DELETE}>
                          <button
                            type="button"
                            onClick={() => setDeleting(p)}
                            className="w-8 h-8 grid place-items-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-600 transition-colors"
                            title={t('common.delete')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </Can>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {/* Pagination */}
        {filtered.length > 0 && (
          <div className="flex justify-between items-center px-5 py-3 border-t border-slate-200 text-sm text-slate-500">
            <span>
              {t('patients.pagShow')} {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} / {filtered.length.toLocaleString('vi-VN')}
            </span>
            <div className="flex gap-1">
              <button
                onClick={() => setPage(Math.max(1, safePage - 1))}
                disabled={safePage === 1}
                className="px-3 py-1.5 rounded border border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
              >‹</button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let n = i + 1
                if (totalPages > 5 && safePage > 3) {
                  n = safePage - 2 + i
                  if (n > totalPages) n = totalPages - 4 + i
                }
                return (
                  <button
                    key={n}
                    onClick={() => setPage(n)}
                    className={`px-3 py-1.5 rounded ${n === safePage ? 'bg-blue-600 text-white' : 'border border-slate-300 hover:bg-slate-50'}`}
                  >{n}</button>
                )
              })}
              <button
                onClick={() => setPage(Math.min(totalPages, safePage + 1))}
                disabled={safePage === totalPages}
                className="px-3 py-1.5 rounded border border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
              >›</button>
            </div>
          </div>
        )}
      </div>

      {/* Add modal */}
      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title={t('patients.addModalTitle')}
        subtitle={t('patients.addModalSubtitle')}
        size="lg"
      >
        <PatientForm onPatientAdded={handleCreate} onCancel={() => setShowAdd(false)} />
      </Modal>

      {/* Edit modal */}
      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? `${t('patients.editModalTitle')}: ${editing.last_name} ${editing.first_name}` : ''}
        size="lg"
      >
        {editing && (
          <PatientForm patient={editing} onPatientAdded={handleUpdate} onCancel={() => setEditing(null)} />
        )}
      </Modal>

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title={t('patients.deleteConfirmTitle')}
        message={
          deleting ? (
            <>
              {t('patients.deleteConfirmMessage')} <b>{deleting.last_name} {deleting.first_name}</b>{t('patients.deleteConfirmTail')}
            </>
          ) : null
        }
        confirmText={t('common.delete')}
        cancelText={t('common.cancel')}
        variant="danger"
        loading={deleteMut.isPending}
      />
    </div>
  )
}
