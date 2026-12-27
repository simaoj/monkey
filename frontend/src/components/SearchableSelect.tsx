import { useEffect, useMemo, useRef, useState } from 'react'

interface Option {
  value: string
  label: string
}

interface SearchableSelectProps {
  options: Option[]
  value: string | null
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  ariaLabel?: string
}

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = 'Selecione...',
  disabled = false,
  ariaLabel,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)

  const selectedLabel = options.find((o) => o.value === value)?.label ?? ''

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q))
  }, [options, query])

  useEffect(() => {
    if (!open) return
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="w-full rounded-md border border-outline-variant bg-surface-container-low p-gutter-md text-on-surface text-left flex items-center justify-between gap-gutter-sm disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <span className={`truncate ${selectedLabel ? '' : 'text-on-surface-variant'}`}>
          {selectedLabel || placeholder}
        </span>
        <span className="material-symbols-outlined text-on-surface-variant">
          {open ? 'expand_less' : 'expand_more'}
        </span>
      </button>

      {open && !disabled && (
        <div className="absolute z-30 left-0 right-0 mt-gutter-xs rounded-md border border-outline-variant bg-surface-container shadow-xl flex flex-col max-h-64 overflow-hidden">
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar..."
            className="border-b border-outline-variant bg-surface-container-low p-gutter-md text-on-surface focus:outline-none"
          />
          <ul className="overflow-y-auto">
            {filtered.length > 0 ? (
              filtered.map((option) => (
                <li key={option.value}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(option.value)
                      setOpen(false)
                      setQuery('')
                    }}
                    className={`w-full text-left px-gutter-md py-gutter-sm hover:bg-surface-container-high ${
                      option.value === value ? 'bg-primary-container text-on-primary-container' : 'text-on-surface'
                    }`}
                  >
                    {option.label}
                  </button>
                </li>
              ))
            ) : (
              <li className="px-gutter-md py-gutter-sm text-on-surface-variant text-body-md">Nenhum resultado</li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
