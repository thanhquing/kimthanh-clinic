'use client'

import { useEffect } from 'react'
import { X } from 'lucide-react'
import toast from 'react-hot-toast'

import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import {
  useInventoryItem,
  useInventoryBatches,
  useStockMovements,
  useDeleteBatch,
} from '@/hooks/use-inventory'
import { getApiErrorMessage } from '@/lib/api-error'
import { useLanguage } from '@/hooks/use-language'

function fmtVND(n: number | null | undefined): string {
  if (n == null) return '—'
  return new Intl.NumberFormat('vi-VN').format(Math.round(n)) + ' ₫'
}

function fmtDate(d?: string | null): string {
  if (!d) return '—'
  try {
    const dt = new Date(d)
    return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`
  } catch {
    return d
  }
}

export default function ItemDetailDrawer({
  itemId,
  onClose,
  onReceive,
}: {
  itemId: number | null
  onClose: () => void
  onReceive: (id: number) => void
}) {
  const { t } = useLanguage()
  const { data: item, isPending } = useInventoryItem(itemId)
  const { data: batches = [] } = useInventoryBatches(itemId)
  const { data: movements = [] } = useStockMovements(
    itemId != null ? { item_id: itemId, limit: 50 } : undefined,
  )
  const deleteBatchMut = useDeleteBatch()

  useEffect(() => {
    if (itemId == null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [itemId, onClose])

  if (itemId == null) return null

  async function handleDeleteBatch(batchId: number) {
    if (!confirm(t('inventoryV2.drawer.batchConfirmDelete'))) return
    try {
      await deleteBatchMut.mutateAsync({ batchId, itemId: itemId as number })
      toast.success(t('inventoryV2.drawer.batchDeleted'))
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/30 animate-fade-in" onClick={onClose} />
      <aside className="fixed inset-y-0 right-0 z-50 w-full sm:w-[480px] bg-white shadow-2xl flex flex-col">
        {isPending || !item ? (
          <div className="flex-1 flex items-center justify-center">
            <LoadingSpinner size="lg" />
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between p-4 border-b">
              <div>
                <h2 className="text-lg font-semibold">{item.name}</h2>
                <div className="text-xs text-slate-500 mt-0.5">
                  <span className="font-mono">{item.sku}</span>
                  {item.category && <> · {item.category}</>} · {item.unit}
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1 hover:bg-slate-100 rounded"
                aria-label={t('inventoryV2.drawer.close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 p-4 border-b">
              <MiniKpi label={t('inventoryV2.drawer.kpiQty')} value={`${item.qty_total} ${item.unit}`} />
              <MiniKpi label={t('inventoryV2.drawer.kpiBatches')} value={String(item.batch_count)} />
              <MiniKpi label={t('inventoryV2.drawer.kpiCost')} value={fmtVND(item.cost_price)} />
            </div>

            <div className="flex-1 overflow-auto p-4">
              <Tabs defaultValue="info">
                <TabsList>
                  <TabsTrigger value="info">{t('inventoryV2.drawer.tabInfo')}</TabsTrigger>
                  <TabsTrigger value="batches">{t('inventoryV2.drawer.tabBatches').replace('{count}', String(batches.length))}</TabsTrigger>
                  <TabsTrigger value="history">{t('inventoryV2.drawer.tabHistory')}</TabsTrigger>
                </TabsList>

                <TabsContent value="info" className="space-y-2 text-sm">
                  <InfoRow label={t('inventoryV2.drawer.infoType')} value={item.item_type} />
                  <InfoRow label={t('inventoryV2.drawer.infoCategory')} value={item.category || '—'} />
                  <InfoRow label={t('inventoryV2.drawer.infoSku')} value={item.sku} mono />
                  <InfoRow label={t('inventoryV2.drawer.infoUnit')} value={item.unit} />
                  <InfoRow label={t('inventoryV2.drawer.infoMinStock')} value={String(item.min_stock)} />
                  <InfoRow label={t('inventoryV2.drawer.infoSupplier')} value={item.default_supplier || '—'} />
                  <InfoRow label={t('inventoryV2.drawer.infoTrackBatches')} value={item.track_batches ? t('inventoryV2.drawer.yes') : t('inventoryV2.drawer.no')} />
                  <InfoRow label={t('inventoryV2.drawer.infoSellPrice')} value={fmtVND(item.sell_price)} />
                  <div className="pt-3">
                    <Button variant="primary" onClick={() => onReceive(item.id)}>
                      {t('inventoryV2.drawer.newBatchBtn')}
                    </Button>
                  </div>
                </TabsContent>

                <TabsContent value="batches" className="space-y-2">
                  {batches.length === 0 ? (
                    <div className="text-sm text-slate-500 py-6 text-center">{t('inventoryV2.drawer.batchesEmpty')}</div>
                  ) : (
                    batches.map((b) => {
                      const canDelete = b.qty_remaining === b.qty_received
                      return (
                        <div
                          key={b.id}
                          className="border border-slate-200 rounded-lg p-3 text-sm"
                        >
                          <div className="flex items-center justify-between">
                            <div className="font-medium">{t('inventoryV2.drawer.batchLabel').replace('{batchNo}', b.batch_no)}</div>
                            <div className="text-xs text-slate-500">
                              {t('inventoryV2.drawer.batchExpiry').replace('{date}', fmtDate(b.expiry_date))}
                            </div>
                          </div>
                          <div className="text-xs text-slate-500 mt-1">
                            {t('inventoryV2.drawer.batchReceived')
                              .replace('{date}', fmtDate(b.received_date))
                              .replace('{received}', String(b.qty_received))
                              .replace('{remaining}', String(b.qty_remaining))}
                          </div>
                          <div className="text-xs text-slate-500">
                            {t('inventoryV2.drawer.batchCost').replace('{cost}', fmtVND(b.cost_per_unit))}
                            {b.supplier && ` · ${b.supplier}`}
                          </div>
                          <div className="mt-2 flex justify-end">
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={!canDelete}
                              title={
                                canDelete
                                  ? ''
                                  : t('inventoryV2.drawer.batchDeleteBlocked')
                                      .replace('{dispensed}', String(b.qty_received - b.qty_remaining))
                                      .replace('{unit}', item.unit)
                              }
                              onClick={() => handleDeleteBatch(b.id)}
                              className="text-rose-600"
                            >
                              {t('inventoryV2.drawer.batchDelete')}
                            </Button>
                          </div>
                        </div>
                      )
                    })
                  )}
                </TabsContent>

                <TabsContent value="history" className="space-y-1">
                  {movements.length === 0 ? (
                    <div className="text-sm text-slate-500 py-6 text-center">
                      {t('inventoryV2.drawer.historyEmpty')}
                    </div>
                  ) : (
                    movements.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between border-b py-2 text-sm"
                      >
                        <div>
                          <div className="font-medium">{m.movement_type}</div>
                          <div className="text-xs text-slate-500">{fmtDate(m.created_at)}</div>
                        </div>
                        <div
                          className={`font-medium ${
                            m.qty_change > 0 ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {m.qty_change > 0 ? '+' : ''}
                          {m.qty_change}
                        </div>
                      </div>
                    ))
                  )}
                </TabsContent>
              </Tabs>
            </div>
          </>
        )}
      </aside>
    </>
  )
}

function MiniKpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-slate-50 rounded-lg p-2">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-sm font-semibold mt-0.5">{value}</div>
    </div>
  )
}

function InfoRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-3 py-1.5 border-b border-slate-100 last:border-b-0">
      <div className="text-slate-500">{label}</div>
      <div className={mono ? 'font-mono' : ''}>{value}</div>
    </div>
  )
}
