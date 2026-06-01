'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'

import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { useCreateInventoryItem } from '@/hooks/use-inventory'
import { getApiErrorMessage } from '@/lib/api-error'
import { useLanguage } from '@/hooks/use-language'
import type { InventoryItemCreate } from '@/types'

const DEFAULT_FORM: InventoryItemCreate = {
  sku: '',
  item_type: 'medication',
  name: '',
  unit: 'viên',
  category: '',
  min_stock: 0,
  track_batches: true,
  default_supplier: '',
  sell_price: undefined,
  is_active: true,
}

export default function CreateItemModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { t } = useLanguage()
  const [form, setForm] = useState<InventoryItemCreate>(DEFAULT_FORM)
  const createMut = useCreateInventoryItem()

  function update<K extends keyof InventoryItemCreate>(k: K, v: InventoryItemCreate[K]) {
    setForm((p) => ({ ...p, [k]: v }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await createMut.mutateAsync({
        ...form,
        category: form.category || null,
        default_supplier: form.default_supplier || null,
      })
      toast.success(t('inventoryV2.toast.itemCreated'))
      setForm(DEFAULT_FORM)
      onClose()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('inventoryV2.modal.createTitle')} size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Input
            label={t('inventoryV2.modal.skuLabel')}
            value={form.sku}
            onChange={(e) => update('sku', e.target.value)}
            placeholder={t('inventoryV2.modal.skuPlaceholder')}
            required
          />
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">{t('inventoryV2.modal.typeLabel')}</label>
            <select
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
              value={form.item_type}
              onChange={(e) =>
                update('item_type', e.target.value as InventoryItemCreate['item_type'])
              }
            >
              <option value="medication">{t('inventoryV2.modal.typeMedication')}</option>
              <option value="consumable">{t('inventoryV2.modal.typeConsumable')}</option>
              <option value="equipment_stock">{t('inventoryV2.modal.typeEquipmentStock')}</option>
            </select>
          </div>
        </div>

        <Input
          label={t('inventoryV2.modal.nameLabel')}
          value={form.name}
          onChange={(e) => update('name', e.target.value)}
          required
        />

        <div className="grid grid-cols-3 gap-3">
          <Input
            label={t('inventoryV2.modal.unitLabel')}
            value={form.unit}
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
            value={form.min_stock}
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
          checked={form.track_batches}
          onChange={(e) => update('track_batches', e.target.checked)}
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('inventoryV2.modal.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={createMut.isPending}>
            {t('inventoryV2.modal.create')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
