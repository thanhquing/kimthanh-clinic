'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Clock } from 'lucide-react'

import { drugsAPI, inventoryAPI, type DrugItem } from '@/lib/api'
import { useLanguage } from '@/hooks/use-language'
import type { InventoryItemWithStock } from '@/types'

// What the consultation form receives when the doctor picks a row. We bundle
// the drug catalog metadata (dosage/frequency/duration defaults) with the
// linked inventory item so the consultation page can both prefill the
// prescription line AND build the structured ``dispensed_items`` payload for
// auto-deduct (TASK-UI-19.5 Sprint 3).
export interface DrugPickResult {
  drug: DrugItem
  inventory: InventoryItemWithStock | null  // null when the drug has no managed inventory yet
}

interface Props {
  onPick: (result: DrugPickResult) => void
}

export function DrugAutocomplete({ onPick }: Props) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement | null>(null)

  const trimmed = query.trim()
  const enabled = open

  // Two queries kept side-by-side: drugs provide dosage defaults (TASK-UI-08),
  // inventory provides qty/HSD/item_id (TASK-UI-19.5). Joining FE-side by
  // ``drug_id`` keeps the BE endpoints unchanged.
  const drugsQ = useQuery({
    queryKey: ['drugs', 'search', trimmed],
    queryFn: () => drugsAPI.search(trimmed || undefined, 15),
    enabled,
    staleTime: 30_000,
  })

  const invQ = useQuery({
    queryKey: ['inventory', 'items', { item_type: 'medication', q: trimmed || undefined, limit: 50 }],
    queryFn: () =>
      inventoryAPI.listItems({
        item_type: 'medication',
        q: trimmed || undefined,
        is_active: true,
        limit: 50,
      }),
    enabled,
    staleTime: 30_000,
  })

  // Map drug_id → inventory item for O(1) lookup when rendering each row.
  const invByDrugId = useMemo(() => {
    const map = new Map<number, InventoryItemWithStock>()
    for (const item of invQ.data ?? []) {
      if (item.drug_id != null) map.set(item.drug_id, item)
    }
    return map
  }, [invQ.data])

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  const handlePick = (drug: DrugItem) => {
    onPick({ drug, inventory: invByDrugId.get(drug.id) ?? null })
    setQuery('')
    setOpen(false)
  }

  const isFetching = drugsQ.isFetching || invQ.isFetching
  const results = drugsQ.data ?? []

  return (
    <div ref={wrapRef} className="relative">
      <input
        type="text"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        placeholder="Tìm thuốc (VD: Paracetamol)…"
        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
      />
      {open && (
        <div className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-72 overflow-y-auto">
          {isFetching && results.length === 0 && (
            <div className="p-3 text-xs text-slate-400">Đang tìm…</div>
          )}
          {!isFetching && results.length === 0 && (
            <div className="p-3 text-xs text-slate-400">Không tìm thấy thuốc khớp.</div>
          )}
          {results.map((d) => {
            const inv = invByDrugId.get(d.id) ?? null
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => handlePick(d)}
                className="block w-full text-left px-3 py-2 hover:bg-blue-50 text-sm border-b border-slate-100 last:border-b-0"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-slate-900 truncate">{d.name}</div>
                    <div className="text-xs text-slate-500 truncate">
                      {d.default_dosage ?? '—'} · {d.default_frequency ?? '—'} ·{' '}
                      {d.default_duration ?? '—'}
                    </div>
                  </div>
                  <StockBadge inv={inv} />
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function StockBadge({ inv }: { inv: InventoryItemWithStock | null }) {
  const { t } = useLanguage()
  if (!inv) {
    return (
      <span
        className="text-[10px] uppercase tracking-wide text-slate-400 whitespace-nowrap"
        title={t('consultation.drugBadge.unmanagedTitle')}
      >
        {t('consultation.drugBadge.unmanaged')}
      </span>
    )
  }

  const qty = inv.qty_total
  const days = inv.days_to_nearest_expiry
  const lowStock = qty < 10
  const expiringSoon = days != null && days >= 0 && days <= 30

  return (
    <div className="flex flex-col items-end gap-0.5 whitespace-nowrap">
      <span className={`text-xs font-medium ${qty === 0 ? 'text-rose-600' : lowStock ? 'text-amber-600' : 'text-emerald-700'}`}>
        {t('consultation.drugBadge.qty').replace('{qty}', String(qty)).replace('{unit}', inv.unit)}
      </span>
      {lowStock && qty > 0 && (
        <span className="inline-flex items-center gap-1 text-[10px] text-rose-600">
          <AlertTriangle className="w-3 h-3" /> {t('consultation.drugBadge.lowStock')}
        </span>
      )}
      {qty === 0 && (
        <span className="inline-flex items-center gap-1 text-[10px] text-rose-700 font-semibold">
          <AlertTriangle className="w-3 h-3" /> {t('consultation.drugBadge.outOfStock')}
        </span>
      )}
      {expiringSoon && (
        <span className="inline-flex items-center gap-1 text-[10px] text-amber-700">
          <Clock className="w-3 h-3" /> {t('consultation.drugBadge.expiryDays').replace('{days}', String(days))}
        </span>
      )}
    </div>
  )
}
