'use client'

import { useMemo, useState } from 'react'
import { MoreHorizontal, Search } from 'lucide-react'
import toast from 'react-hot-toast'

import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { ConfirmDialog } from '@/components/ui/modal'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { useDeleteInventoryItem, useInventoryItems } from '@/hooks/use-inventory'
import { getApiErrorMessage } from '@/lib/api-error'
import { useLanguage } from '@/hooks/use-language'
import type { InventoryItemWithStock } from '@/types'

import ItemDetailDrawer from './ItemDetailDrawer'
import ReceiveBatchModal from './modals/ReceiveBatchModal'
import DispenseManualModal from './modals/DispenseManualModal'
import AdjustStockModal from './modals/AdjustStockModal'
import EditItemModal from './modals/EditItemModal'

function fmtVND(n: number | null | undefined): string {
  if (n == null) return '—'
  return new Intl.NumberFormat('vi-VN').format(Math.round(n)) + ' ₫'
}

function fmtMonthYear(d?: string | null): string {
  if (!d) return '—'
  const [y, m] = d.split('-')
  return `${m}/${y}`
}

function expiryTone(days?: number | null): string {
  if (days == null) return 'text-slate-400'
  if (days < 0) return 'text-rose-700 font-semibold'
  if (days < 30) return 'text-rose-600'
  if (days < 90) return 'text-amber-600'
  return 'text-emerald-600'
}

function qtyTone(qty: number, min: number): string {
  if (qty === 0) return 'text-slate-400'
  if (qty < min) return 'text-rose-600 font-semibold'
  if (qty < min * 2) return 'text-amber-600 font-medium'
  return 'text-emerald-700'
}

export default function TabMedications() {
  return <ItemTable itemType="medication" />
}

export function ItemTable({ itemType }: { itemType: 'medication' | 'consumable' }) {
  const { t } = useLanguage()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [lowOnly, setLowOnly] = useState(false)

  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [receiveItemId, setReceiveItemId] = useState<number | null>(null)
  const [dispenseItemId, setDispenseItemId] = useState<number | null>(null)
  const [adjustItemId, setAdjustItemId] = useState<number | null>(null)
  const [editItemId, setEditItemId] = useState<number | null>(null)
  const [deleteItem, setDeleteItem] = useState<InventoryItemWithStock | null>(null)

  const deleteMut = useDeleteInventoryItem()

  async function confirmSoftDelete() {
    if (!deleteItem) return
    try {
      await deleteMut.mutateAsync(deleteItem.id)
      toast.success(t('inventoryV2.toast.itemDiscontinued').replace('{name}', deleteItem.name))
      setDeleteItem(null)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  const { data: items = [], isPending } = useInventoryItems({
    item_type: itemType,
    is_active: true,
    q: search || undefined,
    category: category || undefined,
    low_stock_only: lowOnly || undefined,
  })

  const categories = useMemo(() => {
    const s = new Set<string>()
    items.forEach((i) => i.category && s.add(i.category))
    return Array.from(s).sort()
  }, [items])

  const isMed = itemType === 'medication'

  return (
    <>
      <Card>
        <CardContent className="pt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[220px]">
              <Input
                placeholder={t('inventoryV2.search.itemPlaceholder')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
            <select
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">{t('inventoryV2.filter.allCategories')}</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <Checkbox
              label={t('inventoryV2.filter.lowOnly')}
              checked={lowOnly}
              onChange={(e) => setLowOnly(e.target.checked)}
            />
          </div>

          {isPending ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner size="lg" />
            </div>
          ) : items.length === 0 ? (
            <div className="text-center text-sm text-slate-500 py-12">{t('inventoryV2.table.empty')}</div>
          ) : (
            <div className="overflow-auto">
              <table className="table min-w-[800px] w-full">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b">
                    <th className="py-2 pr-3">{t('inventoryV2.table.sku')}</th>
                    <th className="py-2 pr-3">{t('inventoryV2.table.name')}</th>
                    <th className="py-2 pr-3">{t('inventoryV2.table.qty')}</th>
                    <th className="py-2 pr-3">{t('inventoryV2.table.min')}</th>
                    {isMed && <th className="py-2 pr-3">{t('inventoryV2.table.nearestExpiry')}</th>}
                    {isMed ? (
                      <th className="py-2 pr-3">{t('inventoryV2.table.costPrice')}</th>
                    ) : (
                      <th className="py-2 pr-3">{t('inventoryV2.table.unit')}</th>
                    )}
                    <th className="py-2 pr-3 w-12"></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      isMed={isMed}
                      onOpen={() => setSelectedId(item.id)}
                      onReceive={() => setReceiveItemId(item.id)}
                      onDispense={() => setDispenseItemId(item.id)}
                      onAdjust={() => setAdjustItemId(item.id)}
                      onEdit={() => setEditItemId(item.id)}
                      onDelete={() => setDeleteItem(item)}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <ItemDetailDrawer
        itemId={selectedId}
        onClose={() => setSelectedId(null)}
        onReceive={(id) => {
          setSelectedId(null)
          setReceiveItemId(id)
        }}
      />

      {receiveItemId != null && (
        <ReceiveBatchModal itemId={receiveItemId} onClose={() => setReceiveItemId(null)} />
      )}
      {dispenseItemId != null && (
        <DispenseManualModal itemId={dispenseItemId} onClose={() => setDispenseItemId(null)} />
      )}
      {adjustItemId != null && (
        <AdjustStockModal itemId={adjustItemId} onClose={() => setAdjustItemId(null)} />
      )}
      {editItemId != null && (
        <EditItemModal itemId={editItemId} onClose={() => setEditItemId(null)} />
      )}
      <ConfirmDialog
        open={deleteItem != null}
        onClose={() => setDeleteItem(null)}
        onConfirm={confirmSoftDelete}
        title={t('inventoryV2.confirm.discontinueTitle')}
        message={
          deleteItem
            ? t('inventoryV2.confirm.discontinueMessage')
                .replace('{name}', deleteItem.name)
                .replace('{sku}', deleteItem.sku)
            : ''
        }
        variant="danger"
        confirmText={t('inventoryV2.menu.discontinue')}
        loading={deleteMut.isPending}
      />
    </>
  )
}

function ItemRow({
  item,
  isMed,
  onOpen,
  onReceive,
  onDispense,
  onAdjust,
  onEdit,
  onDelete,
}: {
  item: InventoryItemWithStock
  isMed: boolean
  onOpen: () => void
  onReceive: () => void
  onDispense: () => void
  onAdjust: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const { t } = useLanguage()
  return (
    <tr className="border-b last:border-b-0 hover:bg-slate-50">
      <td
        className="py-2 pr-3 font-mono text-xs text-slate-600 cursor-pointer"
        onClick={onOpen}
      >
        {item.sku}
      </td>
      <td className="py-2 pr-3 cursor-pointer" onClick={onOpen}>
        <div className="font-medium">{item.name}</div>
        {item.category && <div className="text-xs text-slate-400">{item.category}</div>}
      </td>
      <td className={`py-2 pr-3 ${qtyTone(item.qty_total, item.min_stock)}`}>
        {item.qty_total} {item.unit}
      </td>
      <td className="py-2 pr-3 text-slate-500">{item.min_stock || '—'}</td>
      {isMed && (
        <td className={`py-2 pr-3 ${expiryTone(item.days_to_nearest_expiry)}`}>
          {fmtMonthYear(item.nearest_expiry)}
        </td>
      )}
      {isMed ? (
        <td className="py-2 pr-3 text-slate-600">{fmtVND(item.cost_price)}</td>
      ) : (
        <td className="py-2 pr-3 text-slate-600">{item.unit}</td>
      )}
      <td className="py-2 pr-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="p-1 hover:bg-slate-200 rounded">
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onOpen}>{t('inventoryV2.menu.view')}</DropdownMenuItem>
            <DropdownMenuItem onClick={onReceive}>{t('inventoryV2.menu.receive')}</DropdownMenuItem>
            <DropdownMenuItem onClick={onDispense}>{t('inventoryV2.menu.dispense')}</DropdownMenuItem>
            <DropdownMenuItem onClick={onAdjust}>{t('inventoryV2.menu.adjust')}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onEdit}>{t('inventoryV2.menu.edit')}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-rose-600" onClick={onDelete}>
              {t('inventoryV2.menu.discontinue')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </td>
    </tr>
  )
}
