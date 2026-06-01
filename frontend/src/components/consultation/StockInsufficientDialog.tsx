'use client'

import { AlertTriangle } from 'lucide-react'

import { Modal } from '@/components/ui/modal'
import { useLanguage } from '@/hooks/use-language'
import type { StockAvailabilityIssue } from '@/types'

interface Props {
  open: boolean
  issues: StockAvailabilityIssue[]
  onClose: () => void
}

// Shown when ``POST /medical-records/`` returns 4045 STOCK_INSUFFICIENT. The
// record was NOT saved BE-side (fail-fast pre-flight), so the doctor has to
// adjust the prescription qty or ask admin to receive more stock, then retry.
export default function StockInsufficientDialog({ open, issues, onClose }: Props) {
  const { t } = useLanguage()
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('consultation.stockDialog.title')}
      subtitle={t('consultation.stockDialog.subtitle')}
      size="md"
    >
      <div className="space-y-3">
        <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 text-rose-800 text-sm">
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <p>{t('consultation.stockDialog.warning')}</p>
        </div>

        {issues.length === 0 ? (
          <div className="text-sm text-slate-500">{t('consultation.stockDialog.noDetail')}</div>
        ) : (
          <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
            {issues.map((issue) => (
              <li key={issue.item_id} className="p-3 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 truncate">{issue.item_name}</div>
                  <div className="text-xs text-slate-500">
                    {t('consultation.stockDialog.itemCode').replace('{id}', String(issue.item_id))}
                  </div>
                </div>
                <div className="text-right whitespace-nowrap">
                  <div className="text-rose-700 font-semibold">
                    {t('consultation.stockDialog.required')
                      .replace('{requested}', String(issue.requested_qty))
                      .replace('{available}', String(issue.available_qty))}
                  </div>
                  <div className="text-xs text-slate-500">
                    {t('consultation.stockDialog.short').replace(
                      '{qty}',
                      String(issue.requested_qty - issue.available_qty),
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex justify-end pt-2">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800"
          >
            {t('consultation.stockDialog.button')}
          </button>
        </div>
      </div>
    </Modal>
  )
}
