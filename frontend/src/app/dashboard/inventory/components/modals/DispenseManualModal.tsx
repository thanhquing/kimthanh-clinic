'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'

import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useDispenseManual, useInventoryItem } from '@/hooks/use-inventory'
import { getApiErrorMessage } from '@/lib/api-error'
import { useLanguage } from '@/hooks/use-language'

export default function DispenseManualModal({
  itemId,
  onClose,
}: {
  itemId: number
  onClose: () => void
}) {
  const { t } = useLanguage()
  const { data: item } = useInventoryItem(itemId)
  const dispense = useDispenseManual()

  const [qty, setQty] = useState<number | ''>('')
  const [reason, setReason] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (qty === '' || !reason.trim()) {
      toast.error(t('inventoryV2.dispense.errorMissing'))
      return
    }
    try {
      await dispense.mutateAsync({
        itemId,
        data: { qty: Number(qty), reason: reason.trim() },
      })
      toast.success(t('inventoryV2.dispense.toastSuccess'))
      onClose()
    } catch (err) {
      // STOCK_INSUFFICIENT (4045) — leave modal open
      toast.error(getApiErrorMessage(err))
    }
  }

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={t('inventoryV2.dispense.title')}
      subtitle={
        item
          ? t('inventoryV2.dispense.subtitle')
              .replace('{sku}', item.sku)
              .replace('{name}', item.name)
              .replace('{qty}', String(item.qty_total))
              .replace('{unit}', item.unit)
          : undefined
      }
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <Input
          label={`${t('inventoryV2.dispense.qtyLabel')} ${item ? `(${item.unit})` : ''}`}
          type="number"
          value={qty}
          onChange={(e) => setQty(e.target.value === '' ? '' : Number(e.target.value))}
          required
        />
        <Textarea
          label={t('inventoryV2.dispense.reasonLabel')}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t('inventoryV2.dispense.reasonPlaceholder')}
          required
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('inventoryV2.modal.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={dispense.isPending}>
            {t('inventoryV2.dispense.submit')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
