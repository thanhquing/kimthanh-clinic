'use client'

import { useState } from 'react'
import { Package, AlertTriangle, Clock, Coins, Plus, Trash2, Download } from 'lucide-react'

import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { useInventoryStats, useInventoryItems } from '@/hooks/use-inventory'
import { useEquipmentList } from '@/hooks/use-equipment'
import { inventoryAPI } from '@/lib/api'
import { getApiErrorMessage } from '@/lib/api-error'
import { useLanguage } from '@/hooks/use-language'
import { Can } from '@/components/auth/Can'
import { PERMISSIONS } from '@/lib/permissions'

import TabMedications from './components/TabMedications'
import TabConsumables from './components/TabConsumables'
import TabEquipment from './components/TabEquipment'
import TabMovements from './components/TabMovements'
import TabAlerts from './components/TabAlerts'
import CreateItemModal from './components/modals/CreateItemModal'
import WriteoffExpiredModal from './components/modals/WriteoffExpiredModal'
import toast from 'react-hot-toast'

// RFC-4180-ish CSV escape: wrap in quotes if the cell contains comma, quote, or
// newline; double any internal quotes. Numbers/empties pass through as strings.
function csvEscape(v: unknown): string {
  const s = v == null ? '' : String(v)
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

function fmtVNDShort(n: number | null | undefined): string {
  if (n == null) return '—'
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'tr ₫'
  if (n >= 1_000) return (n / 1_000).toFixed(0) + 'k ₫'
  return new Intl.NumberFormat('vi-VN').format(Math.round(n)) + ' ₫'
}

export default function InventoryPage() {
  const { t } = useLanguage()
  const [activeTab, setActiveTab] = useState('medications')
  const [createOpen, setCreateOpen] = useState(false)
  const [writeoffOpen, setWriteoffOpen] = useState(false)
  const [csvBusy, setCsvBusy] = useState(false)

  const { data: stats } = useInventoryStats()

  // Count badges for tab triggers
  const { data: medItems = [] } = useInventoryItems({ item_type: 'medication', is_active: true })
  const { data: conItems = [] } = useInventoryItems({ item_type: 'consumable', is_active: true })
  const { data: equipment = [] } = useEquipmentList()

  const alertsCount = (stats?.low_stock_count ?? 0) + (stats?.expiring_30d_count ?? 0)

  // Build a 1-shot map of item_id → name+sku so the CSV export doesn't need
  // an N+1 lookup per movement row. Re-uses the lists already loaded for the
  // tab badges above.
  const itemNameByIdForCsv = new Map<number, { name: string; sku: string; unit: string }>()
  for (const it of medItems) itemNameByIdForCsv.set(it.id, { name: it.name, sku: it.sku, unit: it.unit })
  for (const it of conItems) itemNameByIdForCsv.set(it.id, { name: it.name, sku: it.sku, unit: it.unit })

  async function exportMovementsCsv() {
    setCsvBusy(true)
    try {
      // Pull up to ~5000 newest movements. If the clinic ever has more, paginate
      // server-side or add date filters here — but for a single-clinic dataset
      // this is comfortably within the BE limit and fits in a CSV.
      const rows = await inventoryAPI.listMovements({ limit: 5000 })
      const header = [
        t('inventoryV2.csv.header.id'),
        t('inventoryV2.csv.header.time'),
        t('inventoryV2.csv.header.sku'),
        t('inventoryV2.csv.header.item'),
        t('inventoryV2.csv.header.unit'),
        t('inventoryV2.csv.header.type'),
        t('inventoryV2.csv.header.change'),
        t('inventoryV2.csv.header.after'),
        t('inventoryV2.csv.header.batch'),
        t('inventoryV2.csv.header.ref'),
        t('inventoryV2.csv.header.by'),
        t('inventoryV2.csv.header.note'),
      ]
      const lines: string[] = [header.join(',')]
      for (const m of rows) {
        const info = itemNameByIdForCsv.get(m.item_id)
        const cells = [
          m.id,
          new Date(m.created_at).toISOString(),
          info?.sku ?? '',
          info?.name ?? `#${m.item_id}`,
          info?.unit ?? '',
          m.movement_type,
          m.qty_change,
          m.qty_after,
          m.batch_id ?? '',
          m.reference_type ? `${m.reference_type}/${m.reference_id ?? ''}` : '',
          m.performed_by ?? '',
          m.note ?? '',
        ].map(csvEscape)
        lines.push(cells.join(','))
      }
      const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `inventory-movements-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(t('inventoryV2.toast.exportSuccess').replace('{count}', String(rows.length)))
    } catch (err) {
      toast.error(getApiErrorMessage(err, t('inventoryV2.toast.exportFailed')))
    } finally {
      setCsvBusy(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t('inventoryV2.title')}</h1>
          <p className="text-sm text-slate-500">{t('inventoryV2.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            icon={<Download className="w-4 h-4" />}
            onClick={exportMovementsCsv}
            loading={csvBusy}
          >
            {t('inventoryV2.action.exportMovements')}
          </Button>
          <Can permission={PERMISSIONS.INVENTORY_WRITEOFF_EXPIRED}>
            <Button
              variant="outline"
              icon={<Trash2 className="w-4 h-4" />}
              onClick={() => setWriteoffOpen(true)}
            >
              {t('inventoryV2.action.writeoffExpired')}
            </Button>
          </Can>
          <Can permission={PERMISSIONS.INVENTORY_CREATE_ITEM}>
            <Button variant="primary" icon={<Plus className="w-4 h-4" />} onClick={() => setCreateOpen(true)}>
              {t('inventoryV2.action.newItem')}
            </Button>
          </Can>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard
          icon={<Package className="w-5 h-5 text-slate-500" />}
          label={t('inventoryV2.kpi.totalSku')}
          value={String(stats?.total_items ?? 0)}
          subtitle={t('inventoryV2.kpi.totalSkuSubtitle')}
        />
        <KpiCard
          icon={<AlertTriangle className="w-5 h-5 text-rose-500" />}
          label={t('inventoryV2.kpi.lowStock')}
          value={String(stats?.low_stock_count ?? 0)}
          subtitle={t('inventoryV2.kpi.lowStockSubtitle')}
          tone="rose"
          onClick={() => setActiveTab('alerts')}
        />
        <KpiCard
          icon={<Clock className="w-5 h-5 text-amber-500" />}
          label={t('inventoryV2.kpi.expiring')}
          value={String(stats?.expiring_30d_count ?? 0)}
          subtitle={t('inventoryV2.kpi.expiringSubtitle')}
          tone="amber"
          onClick={() => setActiveTab('alerts')}
        />
        <KpiCard
          icon={<Coins className="w-5 h-5 text-emerald-600" />}
          label={t('inventoryV2.kpi.value')}
          value={fmtVNDShort(stats?.inventory_value)}
          subtitle={t('inventoryV2.kpi.valueSubtitle')}
        />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="medications">
            {t('inventoryV2.tabs.medications')} <span className="text-xs text-slate-500 ml-1">{medItems.length}</span>
          </TabsTrigger>
          <TabsTrigger value="consumables">
            {t('inventoryV2.tabs.consumables')} <span className="text-xs text-slate-500 ml-1">{conItems.length}</span>
          </TabsTrigger>
          <TabsTrigger value="equipment">
            {t('inventoryV2.tabs.equipment')} <span className="text-xs text-slate-500 ml-1">{equipment.length}</span>
          </TabsTrigger>
          <TabsTrigger value="movements">{t('inventoryV2.tabs.movements')}</TabsTrigger>
          <TabsTrigger value="alerts">
            {t('inventoryV2.tabs.alerts')}
            {alertsCount > 0 && (
              <span className="ml-1.5 bg-rose-100 text-rose-700 px-1.5 rounded text-xs font-medium">
                {alertsCount}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="medications">
          <TabMedications />
        </TabsContent>
        <TabsContent value="consumables">
          <TabConsumables />
        </TabsContent>
        <TabsContent value="equipment">
          <TabEquipment />
        </TabsContent>
        <TabsContent value="movements">
          <TabMovements />
        </TabsContent>
        <TabsContent value="alerts">
          <TabAlerts />
        </TabsContent>
      </Tabs>

      <CreateItemModal open={createOpen} onClose={() => setCreateOpen(false)} />
      {writeoffOpen && <WriteoffExpiredModal onClose={() => setWriteoffOpen(false)} />}
    </div>
  )
}

function KpiCard({
  icon,
  label,
  value,
  subtitle,
  tone,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  value: string
  subtitle?: string
  tone?: 'amber' | 'rose' | 'emerald'
  onClick?: () => void
}) {
  const toneClass =
    tone === 'rose'
      ? 'text-rose-600'
      : tone === 'amber'
        ? 'text-amber-600'
        : tone === 'emerald'
          ? 'text-emerald-600'
          : 'text-slate-900'
  return (
    <Card
      className={onClick ? 'cursor-pointer hover:shadow-md transition' : ''}
      onClick={onClick}
    >
      <CardContent className="pt-4">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          {icon}
          <span>{label}</span>
        </div>
        <div className={`mt-1 text-2xl font-semibold ${toneClass}`}>{value}</div>
        {subtitle && <div className="text-xs text-slate-500 mt-0.5">{subtitle}</div>}
      </CardContent>
    </Card>
  )
}
