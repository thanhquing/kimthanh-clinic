'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

interface Icd10Entry {
  code: string
  name: string
}

interface Props {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

let cachedList: Icd10Entry[] | null = null
let inflight: Promise<Icd10Entry[]> | null = null

async function loadIcd10(): Promise<Icd10Entry[]> {
  if (cachedList) return cachedList
  if (inflight) return inflight
  inflight = fetch('/data/icd10.json')
    .then((r) => r.json() as Promise<Icd10Entry[]>)
    .then((list) => {
      cachedList = list
      return list
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

export function Icd10Autocomplete({ value, onChange, placeholder }: Props) {
  const [open, setOpen] = useState(false)
  const [list, setList] = useState<Icd10Entry[]>([])
  const wrapRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    loadIcd10().then(setList).catch(() => setList([]))
  }, [])

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  const matches = useMemo(() => {
    if (!open) return []
    const q = value.trim().toLowerCase()
    if (!q) return list.slice(0, 10)
    return list
      .filter((e) => e.code.toLowerCase().includes(q) || e.name.toLowerCase().includes(q))
      .slice(0, 15)
  }, [open, value, list])

  return (
    <div ref={wrapRef} className="relative">
      <input
        type="text"
        value={value}
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder ?? 'VD: J06.9 — Nhiễm khuẩn đường hô hấp trên'}
        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
      />
      {open && matches.length > 0 && (
        <div className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
          {matches.map((e) => (
            <button
              key={e.code}
              type="button"
              onClick={() => {
                onChange(`${e.code} — ${e.name}`)
                setOpen(false)
              }}
              className="block w-full text-left px-3 py-2 hover:bg-blue-50 text-sm border-b border-slate-100 last:border-b-0"
            >
              <span className="font-mono font-semibold text-blue-700 mr-2">{e.code}</span>
              <span className="text-slate-700">{e.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
