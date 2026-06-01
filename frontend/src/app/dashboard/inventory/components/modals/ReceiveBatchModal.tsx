'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

import { Modal } from '@/components/ui/modal'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useInventoryItem, useReceiveBatch } from '@/hooks/use-inventory'
import { getApiErrorMessage } from '@/lib/api-error'
import { useLanguage } from '@/hooks/use-language'

function todayISO(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function ReceiveBatchModal({
  itemId,
  onClose,
}: {
  itemId: number
  onClose: () => void
}) {
  const { t } = useLanguage()
  const { data: item } = useInventoryItem(itemId)
  const receive = useReceiveBatch()

  const [batchNo, setBatchNo] = useState('')
  const [expiryDate, setExpiryDate] = useState('')
  const [qty, setQty] = useState<number | ''>('')
  const [cost, setCost] = useState<number | ''>('')
  const [supplier, setSupplier] = useState('')
  const [note, setNote] = useState('')

  // Default supplier + cost when item loads
  useEffect(() => {
    if (item) {
      if (item.cost_price != null) setCost((p) => (p === '' ? item.cost_price! : p))
      if (item.default_supplier) setSupplier((p) => (p === '' ? item.default_supplier! : p))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (qty === '' || cost === '' || !batchNo || !expiryDate) {
      toast.error(t('inventoryV2.receive.errorMissing'))
      return
    }
    try {
      await receive.mutateAsync({
        itemId,
        data: {
          batch_no: batchNo,
          expiry_date: expiryDate,
          received_date: todayISO(),
          qty_received: Number(qty),
          cost_per_unit: Number(cost),
          supplier: supplier || null,
          note: note || null,
        },
      })
      toast.success(t('inventoryV2.receive.toastSuccess'))
      onClose()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={t('inventoryV2.receive.title')}
      subtitle={item ? `${item.sku} · ${item.name}` : undefined}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Input
            label={t('inventoryV2.receive.batchNoLabel')}
            value={batchNo}
            onChange={(e) => setBatchNo(e.target.value)}
            required
          />
          <Input
            label={t('inventoryV2.receive.expiryLabel')}
            type="date"
            value={expiryDate}
            onChange={(e) => setExpiryDate(e.target.value)}
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input
            label={`${t('inventoryV2.receive.qtyLabel')} ${item ? `(${item.unit})` : ''}`}
            type="number"
            value={qty}
            onChange={(e) => setQty(e.target.value === '' ? '' : Number(e.target.value))}
            required
          />
          <Input
            label={t('inventoryV2.receive.costLabel')}
            type="number"
            value={cost}
            onChange={(e) => setCost(e.target.value === '' ? '' : Number(e.target.value))}
            required
          />
        </div>
        <Input
          label={t('inventoryV2.receive.supplierLabel')}
          value={supplier}
          onChange={(e) => setSupplier(e.target.value)}
        />
        <Textarea label={t('inventoryV2.receive.noteLabel')} value={note} onChange={(e) => setNote(e.target.value)} />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('inventoryV2.modal.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={receive.isPending}>
            {t('inventoryV2.receive.submit')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
