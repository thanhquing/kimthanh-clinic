'use client'

import { useState } from 'react'
import { MoreHorizontal, Search } from 'lucide-react'

import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { useEquipmentList, useUpdateEquipment, useDeleteEquipment } from '@/hooks/use-equipment'
import toast from 'react-hot-toast'
import { getApiErrorMessage } from '@/lib/api-error'
import { useLanguage } from '@/hooks/use-language'
import type { EquipmentAsset } from '@/types'

function fmtDate(d?: string | null): string {
  if (!d) return '—'
  try {
    const dt = new Date(d)
    return `${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`
  } catch {
    return d
  }
}

export default function TabEquipment() {
  const { t } = useLanguage()

  function statusBadge(status: string): { icon: string; tone: string; label: string } {
    switch (status) {
      case 'active':
        return { icon: '🟢', tone: 'text-emerald-600', label: t('inventoryV2.equipment.statusActive') }
      case 'maintenance':
        return { icon: '🟡', tone: 'text-amber-600', label: t('inventoryV2.equipment.statusMaintenance') }
      case 'retired':
        return { icon: '🔴', tone: 'text-rose-600', label: t('inventoryV2.equipment.statusRetired') }
      case 'lost':
        return { icon: '🔴', tone: 'text-rose-600', label: t('inventoryV2.equipment.statusLost') }
      default:
        return { icon: '⚪', tone: 'text-slate-500', label: status }
    }
  }

  function warrantyDisplay(until?: string | null): { text: string; tone: string } {
    if (!until) return { text: '—', tone: 'text-slate-400' }
    const days = Math.floor((new Date(until).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    if (days < 0) return { text: t('inventoryV2.equipment.warrantyExpired'), tone: 'text-rose-600' }
    if (days < 30) return { text: t('inventoryV2.equipment.warrantyRemaining').replace('{days}', String(days)), tone: 'text-amber-600' }
    return { text: fmtDate(until), tone: 'text-slate-600' }
  }

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<string>('')
  const updateMut = useUpdateEquipment()
  const deleteMut = useDeleteEquipment()

  const { data: equipment = [], isPending } = useEquipmentList({
    q: search || undefined,
    status: (status || undefined) as EquipmentAsset['status'] | undefined,
  })

  async function setStatusAction(id: number, newStatus: EquipmentAsset['status']) {
    try {
      await updateMut.mutateAsync({ id, data: { status: newStatus } })
      toast.success(t('inventoryV2.equipment.toastStatusUpdated'))
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  async function handleDelete(id: number) {
    if (!confirm(t('inventoryV2.equipment.confirmDelete'))) return
    try {
      await deleteMut.mutateAsync(id)
      toast.success(t('inventoryV2.equipment.toastDeleted'))
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  return (
    <Card>
      <CardContent className="pt-4 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[220px]">
            <Input
              placeholder={t('inventoryV2.equipment.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>
          <select
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">{t('inventoryV2.equipment.allStatus')}</option>
            <option value="active">{t('inventoryV2.equipment.statusActive')}</option>
            <option value="maintenance">{t('inventoryV2.equipment.statusMaintenance')}</option>
            <option value="retired">{t('inventoryV2.equipment.statusRetired')}</option>
            <option value="lost">{t('inventoryV2.equipment.statusLost')}</option>
          </select>
        </div>

        {isPending ? (
          <div className="flex justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : equipment.length === 0 ? (
          <div className="text-center text-sm text-slate-500 py-12">{t('inventoryV2.equipment.empty')}</div>
        ) : (
          <div className="overflow-auto">
            <table className="table min-w-[800px] w-full">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b">
                  <th className="py-2 pr-3">{t('inventoryV2.equipment.colName')}</th>
                  <th className="py-2 pr-3">{t('inventoryV2.equipment.colSerial')}</th>
                  <th className="py-2 pr-3">{t('inventoryV2.equipment.colPurchase')}</th>
                  <th className="py-2 pr-3">{t('inventoryV2.equipment.colWarranty')}</th>
                  <th className="py-2 pr-3">{t('inventoryV2.equipment.colStatus')}</th>
                  <th className="py-2 pr-3">{t('inventoryV2.equipment.colLocation')}</th>
                  <th className="py-2 pr-3 w-12"></th>
                </tr>
              </thead>
              <tbody>
                {equipment.map((eq) => {
                  const sb = statusBadge(eq.status)
                  const w = warrantyDisplay(eq.warranty_until)
                  return (
                    <tr key={eq.id} className="border-b last:border-b-0 hover:bg-slate-50">
                      <td className="py-2 pr-3 font-medium">{eq.name}</td>
                      <td className="py-2 pr-3 font-mono text-xs text-slate-600">
                        {eq.serial_number || '—'}
                      </td>
                      <td className="py-2 pr-3 text-slate-600">{fmtDate(eq.purchase_date)}</td>
                      <td className={`py-2 pr-3 ${w.tone}`}>{w.text}</td>
                      <td className={`py-2 pr-3 ${sb.tone}`}>
                        {sb.icon} {sb.label}
                      </td>
                      <td className="py-2 pr-3 text-slate-600">{eq.location || '—'}</td>
                      <td className="py-2 pr-3">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button className="p-1 hover:bg-slate-200 rounded">
                              <MoreHorizontal className="w-4 h-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => setStatusAction(eq.id, 'maintenance')}
                            >
                              {t('inventoryV2.equipment.menuMaintenance')}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setStatusAction(eq.id, 'retired')}>
                              {t('inventoryV2.equipment.menuRetired')}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-rose-600"
                              onClick={() => handleDelete(eq.id)}
                            >
                              {t('inventoryV2.equipment.menuDelete')}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
