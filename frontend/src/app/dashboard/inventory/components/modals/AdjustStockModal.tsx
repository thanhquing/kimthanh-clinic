'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'

import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useAdjustStock, useInventoryItem, useInventoryBatches } from '@/hooks/use-inventory'
import { getApiErrorMessage } from '@/lib/api-error'
import { useLanguage } from '@/hooks/use-language'

export default function AdjustStockModal({
  itemId,
  batchId: initialBatchId,
  onClose,
}: {
  itemId: number
  batchId?: number
  onClose: () => void
}) {
  const { t } = useLanguage()
  const { data: item } = useInventoryItem(itemId)
  const { data: batches = [] } = useInventoryBatches(itemId)
  const adjust = useAdjustStock()

  const [batchId, setBatchId] = useState<number | ''>(initialBatchId ?? '')
  const [newQty, setNewQty] = useState<number | ''>('')
  const [reason, setReason] = useState('')

  const needsBatch = item?.track_batches === true

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (newQty === '' || !reason.trim()) {
      toast.error(t('inventoryV2.dispense.errorMissing'))
      return
    }
    if (needsBatch && batchId === '') {
      toast.error(t('inventoryV2.adjust.errorPickBatch'))
      return
    }
    try {
      await adjust.mutateAsync({
        itemId,
        data: {
          batch_id: batchId === '' ? null : Number(batchId),
          new_qty: Number(newQty),
          reason: reason.trim(),
        },
      })
      toast.success(t('inventoryV2.adjust.toastSuccess'))
      onClose()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={t('inventoryV2.adjust.title')}
      subtitle={item ? `${item.sku} · ${item.name}` : undefined}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        {needsBatch && (
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">{t('inventoryV2.adjust.batchLabel')}</label>
            <select
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
              value={batchId}
              onChange={(e) => setBatchId(e.target.value === '' ? '' : Number(e.target.value))}
              required
            >
              <option value="">{t('inventoryV2.adjust.batchPlaceholder')}</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {t('inventoryV2.adjust.batchOption')
                    .replace('{batchNo}', b.batch_no)
                    .replace('{date}', b.expiry_date ?? '—')
                    .replace('{qty}', String(b.qty_remaining))}
                </option>
              ))}
            </select>
          </div>
        )}

        <Input
          label={`${t('inventoryV2.adjust.qtyLabel')} ${item ? `(${item.unit})` : ''}`}
          type="number"
          value={newQty}
          onChange={(e) => setNewQty(e.target.value === '' ? '' : Number(e.target.value))}
          required
        />
        <Textarea
          label={t('inventoryV2.dispense.reasonLabel')}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t('inventoryV2.adjust.reasonPlaceholder')}
          required
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('inventoryV2.modal.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={adjust.isPending}>
            {t('inventoryV2.modal.save')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
