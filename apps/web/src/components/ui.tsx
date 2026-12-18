import type { ReactNode } from 'react'
import { AlertTriangle, ArrowUpRight, Info, Lightbulb, Maximize2, Sparkles, TrendingUp } from 'lucide-react'
import { cn } from '../lib/cn'
import { GLOSSARY_TEXT } from '../lib/metrics'
import type { Insight, InsightTone } from '../lib/types'
import type { DashboardSourceState } from '../lib/dashboardSource'

export function GlossaryNote({ className }: { className?: string }) {
  return (
    <p className={cn('text-[9.5px] leading-relaxed text-muted', className)}>
      <span className="font-semibold text-ink-soft">Keterangan:</span> {GLOSSARY_TEXT} · balita kurang gizi BB/U = berat badan
      kurang menurut umur.
    </p>
  )
}

export function Section({
  id,
  kicker,
  title,
  description,
  aside,
  children,
  className,
}: {
  id?: string
  kicker: string
  title: string
  description?: string
  aside?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section id={id} className={cn('scroll-mt-36 border-t border-line pt-9', className)}>
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <p className="eyebrow mb-2">{kicker}</p>
          <h2 className="font-display text-2xl font-bold leading-tight tracking-[-0.02em] text-ink sm:text-3xl">{title}</h2>
          {description ? <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">{description}</p> : null}
        </div>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>
      {children}
    </section>
  )
}

export const INSIGHT_TONE_STYLES: Record<
  InsightTone,
  { box: string; iconWrap: string; icon: ReactNode; label: string }
> = {
  neutral: {
    box: 'border-line-soft bg-paper-deep/45 text-ink-soft',
    iconWrap: 'bg-white text-teal',
    icon: <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />,
    label: 'Insight',
  },
  positive: {
    box: 'border-teal/20 bg-teal-soft/35 text-ink-soft',
    iconWrap: 'bg-white text-teal',
    icon: <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />,
    label: 'Sinyal positif',
  },
  warning: {
    box: 'border-amber/25 bg-amber-soft/35 text-ink-soft',
    iconWrap: 'bg-white text-amber',
    icon: <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />,
    label: 'Perlu perhatian',
  },
  critical: {
    box: 'border-coral/25 bg-coral-soft/35 text-ink-soft',
    iconWrap: 'bg-white text-coral',
    icon: <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />,
    label: 'Prioritas',
  },
}

export function InsightContent({
  insight,
  compact = false,
  clamp = false,
  className,
}: {
  insight: Insight
  compact?: boolean
  clamp?: boolean
  className?: string
}) {
  const style = INSIGHT_TONE_STYLES[insight.tone]
  if (compact) {
    return (
      <div
        className={cn(
          'insight-strip mt-2 flex shrink-0 items-start gap-2 border-t border-line-soft pt-2',
          className,
        )}
        title={`${insight.headline}. ${insight.body}`}
      >
        <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line-soft', style.iconWrap)}>
          {style.icon}
        </span>
        <p className="min-w-0 text-[9.6px] leading-[1.45] text-ink-soft 2xl:text-[10.5px]">
          {insight.body}
        </p>
      </div>
    )
  }
  return (
    <div className={cn('rounded-xl border px-3.5 py-3', style.box, className)} title={`${insight.headline}. ${insight.body}`}>
      <div className="flex items-start gap-2.5">
        <span className={cn('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line-soft', style.iconWrap)}>
          {style.icon}
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
            <span>Insight</span>
            <span className="rounded-full bg-white/70 px-1.5 py-0.5 text-[8px] tracking-[0.08em]">{style.label}</span>
          </p>
          <p className={cn('mt-1.5 text-[11.5px] leading-relaxed text-ink-soft', clamp && 'line-clamp-3')}>{insight.body}</p>
        </div>
      </div>
    </div>
  )
}

export function ChartCard({
  title,
  subtitle,
  actions,
  children,
  caption,
  className,
  bodyClassName,
  compact = false,
  insight,
  onExpand,
  fullscreen = false,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
  children: ReactNode
  caption?: ReactNode
  className?: string
  bodyClassName?: string
  compact?: boolean
  insight?: Insight
  onExpand?: () => void
  fullscreen?: boolean
}) {
  return (
    <div
      className={cn(
        'card flex min-w-0 flex-col',
        compact ? 'h-full overflow-hidden rounded-2xl p-3 2xl:p-4' : 'p-4 sm:p-5',
        fullscreen && 'h-full',
        className,
      )}
    >
      <div
        className={cn(
          'flex min-w-0 items-start justify-between gap-1.5',
          compact ? 'mb-1.5 flex-wrap' : 'mb-4 flex-col gap-2 lg:flex-row lg:items-start',
        )}
      >
        <div className="min-w-0">
          <h3
            className={cn(
              'font-semibold tracking-[-0.01em] text-ink',
              compact ? 'text-[13px] leading-tight 2xl:text-[15px]' : 'text-base',
            )}
          >
            {title}
          </h3>
          {!compact && subtitle ? <p className="mt-0.5 text-xs leading-relaxed text-muted">{subtitle}</p> : null}
        </div>
        {actions || onExpand ? (
          <div className="flex min-w-0 shrink-0 items-center gap-1">
            {actions}
            {onExpand ? (
              <button
                type="button"
                onClick={onExpand}
                title="Perbesar chart"
                aria-label="Perbesar chart"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line-soft bg-white text-muted transition-colors hover:border-teal/40 hover:text-teal"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className={cn('min-h-0 min-w-0 flex-1', bodyClassName)}>{children}</div>
      {insight ? <InsightContent insight={insight} compact={compact} clamp={compact && !fullscreen} /> : null}
      {!compact && caption ? <div className="chart-caption mt-3 border-t border-line-soft pt-2">{caption}</div> : null}
    </div>
  )
}

export interface SegmentOption {
  value: string
  label: string
  disabled?: boolean
  title?: string
}

export function SegmentedControl({
  value,
  options,
  onChange,
  label,
  size = 'md',
  className,
}: {
  value: string
  options: SegmentOption[]
  onChange: (value: string) => void
  label: string
  size?: 'sm' | 'md'
  className?: string
}) {
  return (
    <div
      className={cn('inline-flex flex-wrap items-center gap-1 rounded-full border border-line bg-white/55 p-1', className)}
      role="group"
      aria-label={label}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          title={option.title}
          disabled={option.disabled}
          onClick={() => onChange(option.value)}
          className={cn(
            'rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
            size === 'sm' ? 'px-2.5 py-1 text-[10.5px]' : 'px-3 py-1.5 text-xs',
            value === option.value
              ? 'bg-teal text-white shadow-sm'
              : 'text-ink-soft hover:bg-paper-deep hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: 'neutral' | 'teal' | 'amber' | 'coral' | 'sage'
  className?: string
}) {
  const tones = {
    neutral: 'border-line bg-white/60 text-ink-soft',
    teal: 'border-teal/20 bg-teal-soft/70 text-teal',
    amber: 'border-amber/20 bg-amber-soft/70 text-amber',
    coral: 'border-coral/20 bg-coral-soft/70 text-coral',
    sage: 'border-sage/25 bg-sage-soft/70 text-sage',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em]',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function FlagBadge({ label, compact = false }: { label: string; compact?: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-amber-soft/80 px-1.5 py-0.5 text-[10px] font-semibold text-amber"
      title={label}
    >
      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
      {compact ? null : <span className="max-w-[11rem] truncate">{label}</span>}
    </span>
  )
}

export function InfoTip({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 text-muted" title={label}>
      <Info className="h-3.5 w-3.5" aria-hidden="true" />
      {children}
    </span>
  )
}

export function Sparkline({
  values,
  width = 104,
  height = 30,
  stroke = '#0f6b66',
  className,
}: {
  values: Array<number | null>
  width?: number
  height?: number
  stroke?: string
  className?: string
}) {
  const valid = values
    .map((value, index) => ({ value, index }))
    .filter((entry): entry is { value: number; index: number } => entry.value !== null && Number.isFinite(entry.value))
  if (!valid.length) return null
  const min = Math.min(...valid.map((entry) => entry.value))
  const max = Math.max(...valid.map((entry) => entry.value))
  const range = max - min || 1
  const pad = 3
  const x = (index: number) => (values.length <= 1 ? width / 2 : pad + (index / (values.length - 1)) * (width - pad * 2))
  const y = (value: number) => height - pad - ((value - min) / range) * (height - pad * 2)
  const path = valid.map((entry, index) => `${index === 0 ? 'M' : 'L'}${x(entry.index).toFixed(1)},${y(entry.value).toFixed(1)}`).join(' ')
  const last = valid[valid.length - 1]
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={className} aria-hidden="true">
      <path d={path} fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(last.index)} cy={y(last.value)} r="2.4" fill={stroke} />
    </svg>
  )
}

export function LegendDots({
  items,
  className,
}: {
  items: Array<{ label: string; color: string }>
  className?: string
}) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] text-muted 2xl:text-xs', className)}>
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
          {item.label}
        </span>
      ))}
    </div>
  )
}

export function DataSourcePill({
  source,
  className,
}: {
  source: DashboardSourceState
  className?: string
}) {
  const isRemote = source.provider === 'api'
  const label = isRemote
    ? source.phase === 'refreshing'
      ? 'Memperbarui data API…'
      : 'Data API'
    : source.phase === 'refreshing'
      ? 'Memeriksa API…'
      : source.phase === 'error'
        ? 'Snapshot lokal (API tidak tersedia)'
        : 'Data lokal'

  const syncTime = source.lastSyncedAt
    ? new Date(source.lastSyncedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    : null
  const detail = source.error
    ? source.error
    : [
        isRemote ? 'Sumber: API Python (/api/v1/dashboard)' : 'Sumber: snapshot JSON publik',
        source.loadId ? `load ${source.loadId.slice(0, 8)}` : null,
        syncTime ? `disinkronkan ${syncTime}` : null,
      ]
        .filter(Boolean)
        .join(' · ')

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-line-soft bg-white/60 px-2 py-0.5 text-[9.5px] font-medium text-muted',
        className,
      )}
      title={detail}
      aria-live="polite"
    >
      <span
        className={cn(
          'h-1.5 w-1.5 shrink-0 rounded-full',
          (isRemote || source.phase === 'idle') && source.phase !== 'error' ? 'bg-teal' : 'bg-amber',
          source.phase === 'refreshing' && 'animate-pulse',
        )}
      />
      {label}
    </span>
  )
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center rounded-xl border border-dashed border-line bg-white/30 px-6 py-8 text-center">
      <p className="text-sm font-semibold text-ink">{title}</p>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-muted">{body}</p>
    </div>
  )
}

export function ArrowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="inline-flex items-center gap-1 text-xs font-semibold text-teal underline decoration-teal/30 underline-offset-4 hover:decoration-teal"
    >
      {children}
      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
    </a>
  )
}
