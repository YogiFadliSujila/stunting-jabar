import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, MapPin, Minus, Search, X } from 'lucide-react'
import type { Region } from '../lib/types'
import { cn } from '../lib/cn'

export function RegionMultiSelect({
  regions,
  selected,
  onChange,
}: {
  regions: Region[]
  selected: Set<string>
  onChange: (next: Set<string>) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement | null>(null)
  const allSelected = regions.length > 0 && regions.every((region) => selected.has(region.code))
  const noneSelected = selected.size === 0
  const partiallySelected = !allSelected && !noneSelected

  useEffect(() => {
    if (!open) return
    const handlePointer = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false)
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return regions
    return regions.filter(
      (region) =>
        region.name.toLowerCase().includes(normalized) ||
        region.shortName.toLowerCase().includes(normalized) ||
        region.code.includes(normalized),
    )
  }, [query, regions])

  const kabupaten = filtered.filter((region) => region.type === 'kabupaten')
  const kota = filtered.filter((region) => region.type === 'kota')

  const toggle = (code: string) => {
    const next = new Set(selected)
    if (next.has(code)) next.delete(code)
    else next.add(code)
    onChange(next)
  }

  const selectAll = () => onChange(new Set(regions.map((region) => region.code)))
  const clearAll = () => onChange(new Set())
  const toggleAll = () => {
    if (allSelected) clearAll()
    else selectAll()
  }

  const label = allSelected
    ? `Semua wilayah (${regions.length})`
    : noneSelected
      ? 'Tidak ada wilayah'
      : selected.size === 1
        ? (regions.find((region) => selected.has(region.code))?.shortName ?? '1 wilayah')
        : `${selected.size} wilayah`

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          'flex h-12 w-full min-w-[13rem] items-center justify-between gap-2 rounded-full border border-line-soft bg-white px-4 text-left text-sm font-medium text-ink transition-colors hover:border-teal/40 2xl:h-14 2xl:px-5',
          open && 'border-teal/50 bg-white ring-2 ring-teal/10',
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <MapPin className="h-4 w-4 shrink-0 text-teal" aria-hidden="true" />
          <span className="truncate">{label}</span>
        </span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted transition-transform', open && 'rotate-180')} />
      </button>

      {open ? (
        <div className="absolute left-0 z-40 mt-2 w-[21rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-line bg-paper shadow-2xl shadow-ink/10">
          <div className="border-b border-line-soft p-3">
            <div className="flex items-center gap-2 rounded-lg border border-line bg-white/70 px-2.5">
              <Search className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari kabupaten/kota…"
                className="h-8 w-full bg-transparent text-xs text-ink outline-none placeholder:text-muted/70"
              />
              {query ? (
                <button type="button" onClick={() => setQuery('')} aria-label="Hapus pencarian">
                  <X className="h-3.5 w-3.5 text-muted" />
                </button>
              ) : null}
            </div>
            <div className="mt-2 flex items-center justify-between text-[10px] text-muted">
              <span>
                {allSelected
                  ? 'Semua wilayah dipilih'
                  : noneSelected
                    ? 'Tidak ada wilayah dipilih'
                    : `${selected.size} dari ${regions.length} dipilih`}
              </span>
              <button type="button" onClick={toggleAll} className="font-semibold text-teal hover:underline">
                {allSelected ? 'Batalkan semua' : 'Pilih semua'}
              </button>
            </div>
          </div>

          <div className="max-h-[20rem] overflow-y-auto p-1.5">
            <button
              type="button"
              role="checkbox"
              aria-checked={allSelected ? true : partiallySelected ? 'mixed' : false}
              onClick={toggleAll}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-ink hover:bg-white/70"
            >
              <span
                className={cn(
                  'flex h-4 w-4 items-center justify-center rounded border',
                  allSelected || partiallySelected
                    ? 'border-teal bg-teal text-white'
                    : 'border-line bg-white',
                )}
              >
                {allSelected ? <Check className="h-3 w-3" /> : partiallySelected ? <Minus className="h-3 w-3" /> : null}
              </span>
              Semua wilayah
            </button>

            {[
              { title: 'Kabupaten', items: kabupaten },
              { title: 'Kota', items: kota },
            ].map((group) =>
              group.items.length ? (
                <div key={group.title} className="mt-1">
                  <p className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                    {group.title} · {group.items.length}
                  </p>
                  {group.items.map((region) => {
                    const checked = selected.has(region.code)
                    return (
                      <button
                        key={region.code}
                        type="button"
                        onClick={() => toggle(region.code)}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-ink-soft hover:bg-white/70 hover:text-ink"
                      >
                        <span
                          className={cn(
                            'flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                            checked ? 'border-teal bg-teal text-white' : 'border-line bg-white',
                          )}
                        >
                          {checked ? <Check className="h-3 w-3" /> : null}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{region.shortName}</span>
                        <span className="tnum text-[10px] text-muted">{region.code}</span>
                      </button>
                    )
                  })}
                </div>
              ) : null,
            )}

            {!filtered.length ? (
              <p className="px-3 py-6 text-center text-xs text-muted">Tidak ada wilayah yang cocok.</p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
