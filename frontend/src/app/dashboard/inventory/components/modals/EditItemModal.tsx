'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { useInventoryItem, useUpdateInventoryItem } from '@/hooks/use-inventory'
import { getApiErrorMessage } from '@/lib/api-error'
import { useLanguage } from '@/hooks/use-language'
import type { InventoryItemUpdate } from '@/types'

interface Props {
  itemId: number
  onClose: () => void
}

// Edit-mode mirror of CreateItemModal. Loads the item via useInventoryItem,
// pre-fills the form, sends partial update via useUpdateInventoryItem. SKU is
// not editable here on purpose — it's a stable identifier referenced in
// movements/audit. Use the admin "merge" flow if you really need to renumber.
export default function EditItemModal({ itemId, onClose }: Props) {
  const { t } = useLanguage()
  const { data: item, isPending } = useInventoryItem(itemId)
  const updateMut = useUpdateInventoryItem()

  const [form, setForm] = useState<InventoryItemUpdate>({})

  useEffect(() => {
    if (!item) return
    setForm({
      name: item.name,
      unit: item.unit,
      category: item.category,
      min_stock: item.min_stock,
      track_batches: item.track_batches,
      default_supplier: item.default_supplier,
      sell_price: item.sell_price,
    })
  }, [item])

  function update<K extends keyof InventoryItemUpdate>(k: K, v: InventoryItemUpdate[K]) {
    setForm((p) => ({ ...p, [k]: v }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await updateMut.mutateAsync({
        id: itemId,
        data: {
          ...form,
          category: form.category || null,
          default_supplier: form.default_supplier || null,
        },
      })
      toast.success(t('inventoryV2.toast.itemUpdated'))
      onClose()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title={t('inventoryV2.modal.editTitle')} subtitle={item?.sku} size="lg">
      {isPending || !item ? (
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label={t('inventoryV2.modal.nameLabel')}
            value={form.name ?? ''}
            onChange={(e) => update('name', e.target.value)}
            required
          />
          <div className="grid grid-cols-3 gap-3">
            <Input
              label={t('inventoryV2.modal.unitLabel')}
              value={form.unit ?? ''}
              onChange={(e) => update('unit', e.target.value)}
              required
            />
            <Input
              label={t('inventoryV2.modal.categoryLabel')}
              value={form.category ?? ''}
              onChange={(e) => update('category', e.target.value)}
            />
            <Input
              label={t('inventoryV2.modal.minStockLabel')}
              type="number"
              value={form.min_stock ?? 0}
              onChange={(e) => update('min_stock', Number(e.target.value) || 0)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label={t('inventoryV2.modal.supplierLabel')}
              value={form.default_supplier ?? ''}
              onChange={(e) => update('default_supplier', e.target.value)}
            />
            <Input
              label={t('inventoryV2.modal.sellPriceLabel')}
              type="number"
              value={form.sell_price ?? ''}
              onChange={(e) =>
                update('sell_price', e.target.value ? Number(e.target.value) : null)
              }
            />
          </div>
          <Checkbox
            label={t('inventoryV2.modal.trackBatchesLabel')}
            checked={!!form.track_batches}
            onChange={(e) => update('track_batches', e.target.checked)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t('inventoryV2.modal.cancel')}
            </Button>
            <Button type="submit" variant="primary" loading={updateMut.isPending}>
              {t('inventoryV2.modal.save')}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
