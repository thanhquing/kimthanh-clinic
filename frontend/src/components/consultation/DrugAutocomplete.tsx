'use client'

import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { drugsAPI, type DrugItem } from '@/lib/api'

interface Props {
  onPick: (drug: DrugItem) => void
}

export function DrugAutocomplete({ onPick }: Props) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement | null>(null)

  const { data: results = [], isFetching } = useQuery({
    queryKey: ['drugs', 'search', query.trim()],
    queryFn: () => drugsAPI.search(query.trim() || undefined, 15),
    enabled: open,
    staleTime: 30_000,
  })

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  const handlePick = (d: DrugItem) => {
    onPick(d)
    setQuery('')
    setOpen(false)
  }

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
        <div className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
          {isFetching && results.length === 0 && (
            <div className="p-3 text-xs text-slate-400">Đang tìm…</div>
          )}
          {!isFetching && results.length === 0 && (
            <div className="p-3 text-xs text-slate-400">Không tìm thấy thuốc khớp.</div>
          )}
          {results.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => handlePick(d)}
              className="block w-full text-left px-3 py-2 hover:bg-blue-50 text-sm border-b border-slate-100 last:border-b-0"
            >
              <div className="font-medium text-slate-900">{d.name}</div>
              <div className="text-xs text-slate-500">
                {d.default_dosage ?? '—'} · {d.default_frequency ?? '—'} · {d.default_duration ?? '—'}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
