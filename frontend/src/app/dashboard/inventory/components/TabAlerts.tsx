'use client'

import { useState } from 'react'
import { AlertTriangle, Clock, Plus } from 'lucide-react'

import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { useInventoryAlerts } from '@/hooks/use-inventory'
import { useLanguage } from '@/hooks/use-language'

import ReceiveBatchModal from './modals/ReceiveBatchModal'

function fmtDate(d: string): string {
  try {
    const dt = new Date(d)
    return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}/${dt.getFullYear()}`
  } catch {
    return d
  }
}

export default function TabAlerts() {
  const { t } = useLanguage()
  const { data, isPending } = useInventoryAlerts(30)
  const [receiveItemId, setReceiveItemId] = useState<number | null>(null)

  if (isPending) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  const lowStock = data?.low_stock ?? []
  const expiring = data?.expiring_soon ?? []

  return (
    <>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              {t('inventoryV2.alerts.lowStock').replace('{count}', String(lowStock.length))}
            </div>
            {lowStock.length === 0 ? (
              <div className="text-sm text-slate-500 py-6 text-center">
                {t('inventoryV2.alerts.lowStockEmpty')}
              </div>
            ) : (
              <div className="space-y-2">
                {lowStock.map((row) => (
                  <div
                    key={row.item_id}
                    className="flex items-center justify-between border border-slate-200 rounded-lg p-3"
                  >
                    <div>
                      <div className="font-medium">
                        <span className="font-mono text-xs text-slate-500 mr-2">{row.sku}</span>
                        {row.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {t('inventoryV2.alerts.qtyLine')
                          .replace('{qty}', String(row.qty_total))
                          .replace('{min}', String(row.min_stock))
                          .replace('{unit}', row.unit)}
                        {row.qty_total === 0 && (
                          <span className="ml-2 text-rose-600 font-semibold">{t('inventoryV2.alerts.outBadge')}</span>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      icon={<Plus className="w-3 h-3" />}
                      onClick={() => setReceiveItemId(row.item_id)}
                    >
                      {t('inventoryV2.alerts.receiveBtn')}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Clock className="w-4 h-4 text-amber-500" />
              {t('inventoryV2.alerts.expiring').replace('{count}', String(expiring.length))}
            </div>
            {expiring.length === 0 ? (
              <div className="text-sm text-slate-500 py-6 text-center">
                {t('inventoryV2.alerts.expiringEmpty')}
              </div>
            ) : (
              <div className="space-y-2">
                {expiring.map((row) => (
                  <div
                    key={row.batch_id}
                    className="border border-slate-200 rounded-lg p-3"
                  >
                    <div className="font-medium">
                      <span className="font-mono text-xs text-slate-500 mr-2">{row.sku}</span>
                      {row.item_name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {t('inventoryV2.alerts.batchLine')
                        .replace('{batchNo}', row.batch_no)
                        .replace('{date}', fmtDate(row.expiry_date))
                        .replace('{days}', String(row.days_to_expiry))
                        .replace('{qty}', String(row.qty_remaining))
                        .replace('{unit}', row.unit)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {receiveItemId != null && (
        <ReceiveBatchModal itemId={receiveItemId} onClose={() => setReceiveItemId(null)} />
      )}
    </>
  )
}
