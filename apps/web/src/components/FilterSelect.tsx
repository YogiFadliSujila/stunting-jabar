import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '../lib/cn'

export interface FilterOption {
  value: string
  label: string
  disabled?: boolean
  group?: string
}

interface MenuPosition {
  top?: number
  bottom?: number
  left?: number
  right?: number
  minWidth: number
}

export function FilterSelect({
  label,
  value,
  display,
  options,
  onChange,
  className,
  size = 'md',
  align = 'left',
}: {
  label: string
  value: string
  display?: string
  options: FilterOption[]
  onChange: (value: string) => void
  className?: string
  size?: 'md' | 'sm'
  align?: 'left' | 'right'
}) {
  const [open, setOpen] = useState(false)
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const selected = options.find((option) => option.value === value)
  const shown = display ?? selected?.label ?? value

  useEffect(() => {
    if (!open) return
    const updatePosition = () => {
      const rect = buttonRef.current?.getBoundingClientRect()
      if (!rect) return
      const gap = size === 'md' ? 6 : 4
      const estimatedHeight = size === 'md' ? 300 : 236
      const spaceBelow = window.innerHeight - rect.bottom - gap
      const spaceAbove = rect.top - gap
      const horizontal =
        align === 'right'
          ? { right: Math.round(window.innerWidth - rect.right) }
          : { left: Math.round(rect.left) }
      const vertical =
        spaceBelow < estimatedHeight && spaceAbove > spaceBelow
          ? { bottom: Math.round(window.innerHeight - rect.top + gap) }
          : { top: Math.round(rect.bottom + gap) }
      setMenuPosition({
        ...vertical,
        ...horizontal,
        minWidth: Math.round(size === 'sm' ? Math.max(rect.width, 176) : rect.width),
      })
    }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, size, align])

  useEffect(() => {
    if (!open) return
    const handlePointer = (event: MouseEvent) => {
      const target = event.target as Node
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return
      setOpen(false)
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

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${shown}`}
        title={`${label}: ${shown}`}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          'flex w-full items-center justify-between gap-2 rounded-full border border-line-soft bg-white text-left transition-colors hover:border-teal/40',
          size === 'md' ? 'h-12 px-3.5 2xl:h-14 2xl:px-4' : 'h-8 px-3 2xl:h-9',
          open && 'border-teal/50 ring-2 ring-teal/10',
        )}
      >
        <span
          className={cn(
            'min-w-0 truncate font-medium text-ink',
            size === 'md' ? 'text-[13px] 2xl:text-sm' : 'text-[10.5px] 2xl:text-[11px]',
          )}
        >
          {shown}
        </span>
        <ChevronDown
          className={cn(
            'shrink-0 text-muted transition-transform',
            size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5',
            open && 'rotate-180',
          )}
        />
      </button>

      {open && menuPosition
        ? createPortal(
            <div
              ref={menuRef}
              style={{
                top: menuPosition.top,
                bottom: menuPosition.bottom,
                left: menuPosition.left,
                right: menuPosition.right,
                minWidth: menuPosition.minWidth,
              }}
              className={cn(
                'fixed z-[80] overflow-hidden border border-line-soft bg-white shadow-xl shadow-ink/10',
                size === 'md'
                  ? 'max-w-[17rem] rounded-xl p-1.5'
                  : 'max-w-[15rem] rounded-lg p-1',
              )}
            >
              <div className={cn('overflow-y-auto', size === 'md' ? 'max-h-72' : 'max-h-56')}>
                {options.map((option, index) => (
                  <div key={`${option.value}-${index}`}>
                    {option.group && option.group !== options[index - 1]?.group ? (
                      <p
                        className={cn(
                          'px-2.5 pb-1 font-bold uppercase tracking-[0.1em] text-muted',
                          size === 'md' ? 'pt-2 text-[9px]' : 'px-2 pt-1.5 text-[8px]',
                        )}
                      >
                        {option.group}
                      </p>
                    ) : null}
                    <button
                      type="button"
                      role="option"
                      aria-selected={option.value === value}
                      disabled={option.disabled}
                      onClick={() => {
                        if (option.disabled) return
                        onChange(option.value)
                        setOpen(false)
                      }}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-lg text-left transition-colors',
                        size === 'md' ? 'px-2.5 py-2 text-xs' : 'px-2 py-1.5 text-[10.5px]',
                        option.value === value
                          ? 'bg-teal-soft/60 font-semibold text-teal'
                          : 'text-ink-soft hover:bg-paper-deep',
                        option.disabled && 'cursor-not-allowed text-muted line-through opacity-60',
                      )}
                    >
                      <span
                        className={cn(
                          'flex shrink-0 items-center justify-center',
                          size === 'md' ? 'h-3.5 w-3.5' : 'h-3 w-3',
                        )}
                      >
                        {option.value === value ? (
                          <Check className={size === 'md' ? 'h-3.5 w-3.5' : 'h-3 w-3'} />
                        ) : null}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{option.label}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
