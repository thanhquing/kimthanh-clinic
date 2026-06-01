'use client'

import { useEffect } from 'react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'

import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { useWriteoffExpired } from '@/hooks/use-inventory'
import { getApiErrorMessage } from '@/lib/api-error'
import { useLanguage } from '@/hooks/use-language'

function fmtVND(n: number | null | undefined): string {
  if (n == null) return '—'
  return new Intl.NumberFormat('vi-VN').format(Math.round(n)) + ' ₫'
}

function fmtDate(s: string | null | undefined): string {
  if (!s) return '—'
  try {
    return format(new Date(s), 'dd/MM/yyyy')
  } catch {
    return s
  }
}

// 2-step admin flow: dry-run preview lists every batch BE would zero, plus the
// total VND loss. Confirm to commit. Re-uses the same hook with dryRun=false.
export default function WriteoffExpiredModal({ onClose }: { onClose: () => void }) {
  const { t } = useLanguage()
  const previewMut = useWriteoffExpired()
  const confirmMut = useWriteoffExpired()

  useEffect(() => {
    previewMut.mutate({ dryRun: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const preview = previewMut.data ?? []
  const totalLoss = preview.reduce((acc, r) => acc + (r.cost_loss ?? 0), 0)

  async function handleConfirm() {
    try {
      await confirmMut.mutateAsync({ dryRun: false })
      toast.success(
        t('inventoryV2.writeoff.toastSuccess')
          .replace('{count}', String(preview.length))
          .replace('{loss}', fmtVND(totalLoss)),
      )
      onClose()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={t('inventoryV2.writeoff.title')}
      subtitle={t('inventoryV2.writeoff.subtitle')}
      size="lg"
    >
      {previewMut.isPending ? (
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      ) : preview.length === 0 ? (
        <div className="text-center text-sm text-slate-500 py-8">
          {t('inventoryV2.writeoff.empty')}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-auto max-h-[400px]">
            <table className="table w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b">
                  <th className="py-2 pr-3">{t('inventoryV2.writeoff.colItem')}</th>
                  <th className="py-2 pr-3">{t('inventoryV2.writeoff.colBatch')}</th>
                  <th className="py-2 pr-3">{t('inventoryV2.writeoff.colExpiry')}</th>
                  <th className="py-2 pr-3 text-right">{t('inventoryV2.writeoff.colQty')}</th>
                  <th className="py-2 pr-3 text-right">{t('inventoryV2.writeoff.colLoss')}</th>
                </tr>
              </thead>
              <tbody>
                {preview.map((r) => (
                  <tr key={r.batch_id} className="border-b last:border-b-0">
                    <td className="py-2 pr-3">
                      <div className="font-medium">{r.item_name}</div>
                      <div className="text-xs text-slate-400 font-mono">#{r.item_id}</div>
                    </td>
                    <td className="py-2 pr-3 font-mono text-xs">{r.batch_no ?? '—'}</td>
                    <td className="py-2 pr-3 text-rose-600">{fmtDate(r.expiry_date)}</td>
                    <td className="py-2 pr-3 text-right text-rose-600 font-medium">{r.qty}</td>
                    <td className="py-2 pr-3 text-right text-rose-600">{fmtVND(r.cost_loss)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2">
                  <td colSpan={4} className="py-2 pr-3 text-right text-sm font-semibold">
                    {t('inventoryV2.writeoff.totalLoss')}
                  </td>
                  <td className="py-2 pr-3 text-right text-rose-700 font-bold">
                    {fmtVND(totalLoss)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              {t('inventoryV2.modal.cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirm}
              loading={confirmMut.isPending}
            >
              {t('inventoryV2.writeoff.confirmBtn').replace('{count}', String(preview.length))}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
