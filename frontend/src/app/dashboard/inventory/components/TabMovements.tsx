'use client'

import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import {
  useInventoryItems,
  useStockMovements,
  useStockMovementsCount,
} from '@/hooks/use-inventory'
import { useLanguage } from '@/hooks/use-language'
import type { StockMovement, StockMovementSearchParams } from '@/types'

const PAGE_SIZE = 25

function fmtDateTime(d: string): string {
  const dt = new Date(d)
  const dd = String(dt.getDate()).padStart(2, '0')
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const hh = String(dt.getHours()).padStart(2, '0')
  const mn = String(dt.getMinutes()).padStart(2, '0')
  return `${dd}/${mm} ${hh}:${mn}`
}

export default function TabMovements() {
  const { t } = useLanguage()

  function typeBadge(mt: StockMovement['movement_type']) {
    switch (mt) {
      case 'receive':
        return { icon: '🔵', label: t('inventoryV2.movement.receive'), tone: 'text-blue-600' }
      case 'dispense':
        return { icon: '🟢', label: t('inventoryV2.movement.dispense'), tone: 'text-emerald-600' }
      case 'adjust':
        return { icon: '🟡', label: t('inventoryV2.movement.adjust'), tone: 'text-amber-600' }
      case 'expire_writeoff':
        return { icon: '🔴', label: t('inventoryV2.movement.expire'), tone: 'text-rose-600' }
      case 'return':
        return { icon: '🟣', label: t('inventoryV2.movement.return'), tone: 'text-purple-600' }
    }
  }

  const [page, setPage] = useState(0)
  const [typeFilter, setTypeFilter] = useState<StockMovementSearchParams['movement_type'] | ''>('')

  const params: StockMovementSearchParams = {
    skip: page * PAGE_SIZE,
    limit: PAGE_SIZE,
    movement_type: typeFilter || undefined,
  }
  const countParams = { movement_type: typeFilter || undefined }

  const { data: movements = [], isPending } = useStockMovements(params)
  const { data: countData } = useStockMovementsCount(countParams)
  const total = countData?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  // One bulk query feeds every page's name lookup — much cheaper than per-row
  // detail fetches. Inactive items included so historical movements still
  // resolve to a name after the item is soft-deleted.
  const { data: allItems = [] } = useInventoryItems({ is_active: undefined, limit: 1000 })
  const itemById = useMemo(() => {
    const map = new Map<number, { name: string; sku: string; unit: string }>()
    for (const i of allItems) map.set(i.id, { name: i.name, sku: i.sku, unit: i.unit })
    return map
  }, [allItems])

  return (
    <Card>
      <CardContent className="pt-4 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            value={typeFilter}
            onChange={(e) => {
              setPage(0)
              setTypeFilter(e.target.value as typeof typeFilter)
            }}
          >
            <option value="">{t('inventoryV2.movement.allTypes')}</option>
            <option value="receive">{t('inventoryV2.movement.receive')}</option>
            <option value="dispense">{t('inventoryV2.movement.dispense')}</option>
            <option value="adjust">{t('inventoryV2.movement.adjust')}</option>
            <option value="expire_writeoff">{t('inventoryV2.movement.expire')}</option>
            <option value="return">{t('inventoryV2.movement.return')}</option>
          </select>
        </div>

        {isPending ? (
          <div className="flex justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : movements.length === 0 ? (
          <div className="text-center text-sm text-slate-500 py-12">{t('inventoryV2.movement.empty')}</div>
        ) : (
          <div className="overflow-auto">
            <table className="table min-w-[700px] w-full">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b">
                  <th className="py-2 pr-3">{t('inventoryV2.movement.colTime')}</th>
                  <th className="py-2 pr-3">{t('inventoryV2.movement.colType')}</th>
                  <th className="py-2 pr-3">{t('inventoryV2.movement.colItem')}</th>
                  <th className="py-2 pr-3">{t('inventoryV2.movement.colQty')}</th>
                  <th className="py-2 pr-3">{t('inventoryV2.movement.colAfter')}</th>
                  <th className="py-2 pr-3">{t('inventoryV2.movement.colRef')}</th>
                  <th className="py-2 pr-3">{t('inventoryV2.movement.colNote')}</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => {
                  const b = typeBadge(m.movement_type)
                  const info = itemById.get(m.item_id)
                  return (
                    <tr key={m.id} className="border-b last:border-b-0 hover:bg-slate-50">
                      <td className="py-2 pr-3 text-slate-600">{fmtDateTime(m.created_at)}</td>
                      <td className={`py-2 pr-3 ${b.tone}`}>
                        {b.icon} {b.label}
                      </td>
                      <td className="py-2 pr-3">
                        {info ? (
                          <>
                            <div className="font-medium text-sm">{info.name}</div>
                            <div className="text-xs text-slate-400 font-mono">{info.sku}</div>
                          </>
                        ) : (
                          <span className="font-mono text-xs text-slate-400">#{m.item_id}</span>
                        )}
                      </td>
                      <td
                        className={`py-2 pr-3 font-medium ${
                          m.qty_change > 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {m.qty_change > 0 ? '+' : ''}
                        {m.qty_change} {info?.unit ?? ''}
                      </td>
                      <td className="py-2 pr-3 text-slate-600">{m.qty_after}</td>
                      <td className="py-2 pr-3 text-xs text-slate-500">
                        {m.reference_type && m.reference_id
                          ? `${m.reference_type}#${m.reference_id}`
                          : '—'}
                      </td>
                      <td className="py-2 pr-3 text-xs text-slate-500 max-w-[240px] truncate">
                        {m.note || '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 text-sm text-slate-600">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            icon={<ChevronLeft className="w-4 h-4" />}
          >
            {t('inventoryV2.movement.prev')}
          </Button>
          <span>
            {t('inventoryV2.movement.page').replace('{page}', String(page + 1)).replace('{total}', String(totalPages))}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            icon={<ChevronRight className="w-4 h-4" />}
            iconPosition="right"
          >
            {t('inventoryV2.movement.next')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
