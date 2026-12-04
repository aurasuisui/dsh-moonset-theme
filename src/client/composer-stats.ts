/**
 * Native inline composer stats pills (0.1.12) — mounted directly inside the
 * composer card's toolbar row via DSH's `'conversation.input.right'` list slot.
 *
 * Uses the exact same lazy `require('react')` + `createElement` seam as
 * `settings-section.tsx` (zero JSX syntax, zero `@types/react`, zero
 * `@deepseek-ai/*` value imports), so `tsdown.client.ts`'s bundle-purity gate
 * and `coexist-check.mjs`'s module-table audit stay clean (`react` only).
 *
 * Reads the four standard `session`-scope projections supplied to every
 * `conversation.input.right` occupant through `props.useProjection`:
 *  - `sessionStats`
 *  - `tokenUsage`
 *  - `contextPressure`
 *  - `contextBreakdown`
 */

/** Official list slot inside `InputBar`'s trailing toolbar group. */
export const MOONSET_COMPOSER_STATS_SLOT = 'conversation.input.right' as const

/** Slot entry identity under `conversation.input.right`. */
export const MOONSET_COMPOSER_STATS_ID = 'moonset-composer-stats' as const

/** Projection snapshot shape of `sessionStats` (`@deepseek-ai/dsh-session-stats`). */
export interface SessionStatsReading {
  readonly turns: number
  readonly steps: number
  readonly llmMs: number
  readonly toolMs: number
  readonly ttftMs: number
  readonly ttftSteps: number
  readonly decodeMs: number
  readonly decodeTokens: number
}

/** Projection snapshot shape of `tokenUsage` (`@deepseek-ai/dsh-token-meter`). */
export interface TokenUsageReading {
  readonly uncachedInputTokens: number
  readonly outputTokens: number
  readonly cacheReadTokens: number
  readonly cacheWriteTokens: number
}

/** Projection snapshot shape of `contextPressure` (`@deepseek-ai/dsh-token-meter`). */
export interface ContextPressureReading {
  readonly pressureTokens?: number
  readonly projectedTokens?: number
  readonly contextWindow?: number
}

/** Projection snapshot shape of `contextBreakdown` (`@deepseek-ai/dsh-token-meter`). */
export interface ContextBreakdownReading {
  readonly systemTokens: number
  readonly toolsTokens: number
  readonly messageTokens: number
}

/** Localized strings passed down from the Moonset locale binding. */
export interface ComposerStatsLabels {
  readonly turnsUnit: string
  readonly stepsUnit: string
  readonly cacheHit: string
  readonly cachedShort: string
  readonly activityTitle: string
  readonly llmTime: string
  readonly toolTime: string
  readonly ttft: string
  readonly speed: string
  readonly usageTitle: string
  readonly input: string
  readonly cacheRead: string
  readonly cacheWrite: string
  readonly output: string
  readonly contextTitle: string
  readonly system: string
  readonly tools: string
  readonly messages: string
}

/** Runtime props delivered to {@link MoonsetComposerStats} by `slots.register`. */
export interface MoonsetComposerStatsProps {
  readonly isActive: () => boolean
  readonly subscribe: (listener: () => void) => () => void
  readonly getLabels: () => ComposerStatsLabels
  readonly useProjection?: (key: string) => unknown
}

/** One key-value row in a click-open stats popover. */
export interface StatDetailRow {
  readonly label: string
  readonly value: string
  readonly swatchVar?: string
}

/** Derived display model for the inline stats cluster. */
export interface InlineStatsModel {
  readonly activity?: {
    readonly primary: string
    readonly secondary?: string
    readonly summary: string
    readonly detail?: {
      readonly title: string
      readonly badge: string
      readonly rows: readonly StatDetailRow[]
    }
  }
  readonly usage?: {
    readonly primary: string
    readonly secondary?: string
    readonly summary: string
    readonly detail: {
      readonly title: string
      readonly badge: string
      readonly rows: readonly StatDetailRow[]
    }
  }
  readonly context?: {
    readonly percent: number
    readonly colorVar: string
    readonly summary: string
    readonly detail: {
      readonly title: string
      readonly badge: string
      readonly segments: readonly { readonly key: string; readonly width: number; readonly colorVar?: string }[]
      readonly rows: readonly StatDetailRow[]
    }
  }
}

type StatKind = 'activity' | 'usage' | 'context'

interface ReactSurface {
  createElement(type: unknown, props: Record<string, unknown> | null, ...children: readonly unknown[]): unknown
  useState<S>(initial: S): readonly [S, (next: S) => void]
  useRef<T>(initial: T): { current: T }
  useEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void
}

let reactSurface: ReactSurface | undefined

function react(): ReactSurface {
  reactSurface ??= require('react') as ReactSurface
  return reactSurface
}

/** Compact token count: `517` / `12.2K` / `241M`. */
export function formatTokens(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  const scaled = (candidate: number): string =>
    candidate >= 100 ? String(Math.round(candidate)) : String(Math.round(candidate * 10) / 10)
  if (value < 1_000) return String(Math.round(value))
  if (value < 1_000_000) return `${scaled(value / 1_000)}K`
  return `${scaled(value / 1_000_000)}M`
}

/** Exact integer token count with thousands commas. */
export function formatExactTokens(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0
  return safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

/** Compact duration: `45.2s` under a minute, `2m42s` from 60s onward. */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0s'
  const seconds = ms / 1_000
  if (seconds < 60) return `${Math.round(seconds * 10) / 10}s`
  const whole = Math.round(seconds)
  return `${Math.floor(whole / 60)}m${whole % 60}s`
}

/** Tokens-per-second reading: 1 decimal below 10, rounded integer from 10 onward. */
export function formatTokensPerSecond(tps: number): string {
  if (!Number.isFinite(tps) || tps <= 0) return '0'
  return tps >= 10 ? String(Math.round(tps)) : String(Math.round(tps * 10) / 10)
}

/**
 * Honest cache-hit percentage without rounding a partial hit up to `'100'`.
 * Matches `dsh-client-ui-chat/src/client/chat/token-format.ts`.
 */
export function formatCacheHitPercent(cacheReadTokens: number, promptTokens: number): string | null {
  if (!Number.isFinite(promptTokens) || promptTokens <= 0) return null
  const clampedRead = Math.max(0, Math.min(promptTokens, cacheReadTokens))
  const missed = promptTokens - clampedRead
  if (missed === 0) return '100'
  const rounded = Math.round((clampedRead / promptTokens) * 100)
  if (rounded < 100) return String(rounded)
  let places = 1
  let scaledDoubleGap = missed * 200
  const denominatorTens = Math.floor(promptTokens / 10)
  while (scaledDoubleGap <= denominatorTens) {
    scaledDoubleGap *= 10
    places += 1
  }
  const denominatorOnes = promptTokens % 10
  let roundedLoss = 5
  for (let loss = 1; loss < 5; loss += 1) {
    const factor = loss * 2 + 1
    const threshold = factor * denominatorTens + Math.floor((factor * denominatorOnes) / 10)
    if (scaledDoubleGap <= threshold) {
      roundedLoss = loss
      break
    }
  }
  return `99.${'9'.repeat(places - 1)}${10 - roundedLoss}`
}

/** Bounded context occupancy percentage + token counts, or `null` when unknown. */
export function resolveContextOccupancy(
  pressure: ContextPressureReading | undefined,
): { readonly percent: number; readonly usedTokens: number; readonly contextWindow: number } | null {
  const usedTokens = pressure?.projectedTokens ?? pressure?.pressureTokens
  const contextWindow = pressure?.contextWindow
  if (
    typeof usedTokens !== 'number'
    || typeof contextWindow !== 'number'
    || !Number.isFinite(usedTokens)
    || !Number.isFinite(contextWindow)
    || contextWindow <= 0
  ) {
    return null
  }
  return {
    percent: Math.min(100, Math.max(0, Math.round((usedTokens / contextWindow) * 100))),
    usedTokens,
    contextWindow,
  }
}

/** Semantic color token for the context ring by occupancy tier. */
export function contextRingColorVar(percent: number): string {
  if (percent >= 90) return '--dsw-alias-state-error-primary'
  if (percent >= 75) return '--dsw-static-amber-600'
  return '--dsw-static-deepseek-500'
}

/**
 * Derive the display model for all three inline stats pills from live DSH
 * projections. Returns `null` when inactive or when there is nothing to show.
 */
export function deriveInlineStatsModel(input: {
  readonly active: boolean
  readonly stats: SessionStatsReading | undefined
  readonly usage: TokenUsageReading | undefined
  readonly pressure: ContextPressureReading | undefined
  readonly breakdown: ContextBreakdownReading | undefined
  readonly labels: ComposerStatsLabels
}): InlineStatsModel | null {
  if (!input.active) return null
  const { stats, usage, pressure, breakdown, labels } = input
  const hasCjk = /[^\x00-\x7F]/.test(labels.turnsUnit)

  let activity: InlineStatsModel['activity']
  if (stats !== undefined && stats.steps > 0) {
    const counts = hasCjk
      ? `${stats.turns} ${labels.turnsUnit} ${stats.steps} ${labels.stepsUnit}`
      : `${stats.turns}${labels.turnsUnit} ${stats.steps}${labels.stepsUnit}`
    const speedText = stats.decodeMs > 0 && stats.decodeTokens > 0
      ? `${formatTokensPerSecond(stats.decodeTokens / (stats.decodeMs / 1_000))} tok/s`
      : null
    const rows: StatDetailRow[] = []
    if (stats.llmMs > 0) rows.push({ label: labels.llmTime, value: formatDuration(stats.llmMs) })
    if (stats.toolMs > 0) rows.push({ label: labels.toolTime, value: formatDuration(stats.toolMs) })
    if (stats.ttftSteps > 0 && stats.ttftMs > 0) {
      rows.push({ label: labels.ttft, value: formatDuration(stats.ttftMs / stats.ttftSteps) })
    }
    if (speedText !== null) rows.push({ label: labels.speed, value: speedText })
    activity = {
      primary: counts,
      ...(speedText === null ? {} : { secondary: speedText }),
      summary: speedText === null ? counts : `${counts} · ${speedText}`,
      ...(rows.length > 0
        ? {
            detail: {
              title: labels.activityTitle,
              badge: `${stats.turns} ${labels.turnsUnit} · ${stats.steps} ${labels.stepsUnit}`,
              rows,
            },
          }
        : {}),
    }
  }

  let usageModel: InlineStatsModel['usage']
  if (usage !== undefined) {
    const billedInput = usage.uncachedInputTokens + usage.cacheReadTokens + usage.cacheWriteTokens
    if (billedInput > 0 || usage.outputTokens > 0) {
      const total = billedInput + usage.outputTokens
      const cacheHit = formatCacheHitPercent(usage.cacheReadTokens, billedInput)
      const totalCompact = formatTokens(total)
      const cacheShort = cacheHit === null
        ? undefined
        : /[^\x00-\x7F]/.test(labels.cachedShort)
          ? `${labels.cachedShort} ${cacheHit}%`
          : `${cacheHit}% ${labels.cachedShort}`
      const primary = cacheShort === undefined ? `${totalCompact} tok` : totalCompact
      const rows: StatDetailRow[] = []
      if (cacheHit !== null) rows.push({ label: labels.cacheHit, value: `${cacheHit}%` })
      rows.push({ label: labels.input, value: `${formatExactTokens(usage.uncachedInputTokens)} tok` })
      rows.push({ label: labels.cacheRead, value: `${formatExactTokens(usage.cacheReadTokens)} tok` })
      if (usage.cacheWriteTokens !== 0) {
        rows.push({ label: labels.cacheWrite, value: `${formatExactTokens(usage.cacheWriteTokens)} tok` })
      }
      rows.push({ label: labels.output, value: `${formatExactTokens(usage.outputTokens)} tok` })
      usageModel = {
        primary,
        ...(cacheShort === undefined ? {} : { secondary: cacheShort }),
        summary: cacheShort === undefined ? primary : `${primary} · ${cacheShort}`,
        detail: {
          title: labels.usageTitle,
          badge: `${formatExactTokens(total)} tok`,
          rows,
        },
      }
    }
  }

  let contextModel: InlineStatsModel['context']
  const occupancy = resolveContextOccupancy(pressure)
  if (occupancy !== null) {
    const breakdownTotal = breakdown === undefined
      ? 0
      : breakdown.systemTokens + breakdown.toolsTokens + breakdown.messageTokens
    const rawParts = breakdown === undefined || breakdownTotal <= 0
      ? [{ key: 'total', width: occupancy.percent, colorVar: undefined }]
      : [
          { key: 'system', width: (occupancy.percent * breakdown.systemTokens) / breakdownTotal, colorVar: '--dsw-alias-chart-system' },
          { key: 'tools', width: (occupancy.percent * breakdown.toolsTokens) / breakdownTotal, colorVar: '--dsw-alias-chart-tools' },
          { key: 'messages', width: (occupancy.percent * breakdown.messageTokens) / breakdownTotal, colorVar: '--dsw-alias-chart-messages' },
        ]
    const segments = rawParts.filter((part) => part.width > 0)
    const rows: StatDetailRow[] = breakdown === undefined
      ? []
      : [
          { label: labels.system, value: `~${formatTokens(breakdown.systemTokens)}`, swatchVar: '--dsw-alias-chart-system' },
          { label: labels.tools, value: `~${formatTokens(breakdown.toolsTokens)}`, swatchVar: '--dsw-alias-chart-tools' },
          { label: labels.messages, value: `~${formatTokens(breakdown.messageTokens)}`, swatchVar: '--dsw-alias-chart-messages' },
        ]
    contextModel = {
      percent: occupancy.percent,
      colorVar: contextRingColorVar(occupancy.percent),
      summary: `${occupancy.percent}%`,
      detail: {
        title: labels.contextTitle,
        badge: `${occupancy.percent}% · ~${formatTokens(occupancy.usedTokens)} / ${formatTokens(occupancy.contextWindow)}`,
        segments,
        rows,
      },
    }
  }

  if (activity === undefined && usageModel === undefined && contextModel === undefined) {
    return null
  }
  return {
    ...(activity === undefined ? {} : { activity }),
    ...(usageModel === undefined ? {} : { usage: usageModel }),
    ...(contextModel === undefined ? {} : { context: contextModel }),
  }
}

function asSessionStats(raw: unknown): SessionStatsReading | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const record = raw as Partial<SessionStatsReading>
  if (typeof record.turns !== 'number' || typeof record.steps !== 'number') return undefined
  return {
    turns: record.turns,
    steps: record.steps,
    llmMs: typeof record.llmMs === 'number' ? record.llmMs : 0,
    toolMs: typeof record.toolMs === 'number' ? record.toolMs : 0,
    ttftMs: typeof record.ttftMs === 'number' ? record.ttftMs : 0,
    ttftSteps: typeof record.ttftSteps === 'number' ? record.ttftSteps : 0,
    decodeMs: typeof record.decodeMs === 'number' ? record.decodeMs : 0,
    decodeTokens: typeof record.decodeTokens === 'number' ? record.decodeTokens : 0,
  }
}

function asTokenUsage(raw: unknown): TokenUsageReading | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const record = raw as Partial<TokenUsageReading>
  if (typeof record.outputTokens !== 'number' || typeof record.uncachedInputTokens !== 'number') return undefined
  return {
    uncachedInputTokens: record.uncachedInputTokens,
    outputTokens: record.outputTokens,
    cacheReadTokens: typeof record.cacheReadTokens === 'number' ? record.cacheReadTokens : 0,
    cacheWriteTokens: typeof record.cacheWriteTokens === 'number' ? record.cacheWriteTokens : 0,
  }
}

function asContextPressure(raw: unknown): ContextPressureReading | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  return raw as ContextPressureReading
}

function asContextBreakdown(raw: unknown): ContextBreakdownReading | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  const record = raw as Partial<ContextBreakdownReading>
  if (
    typeof record.systemTokens !== 'number'
    || typeof record.toolsTokens !== 'number'
    || typeof record.messageTokens !== 'number'
  ) {
    return undefined
  }
  return record as ContextBreakdownReading
}

const CLUSTER_STYLE: Record<string, string | number> = {
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 1,
  flex: 'none',
  height: 26,
  padding: '0 3px',
  marginInline: 'auto',
  borderRadius: 999,
  cornerShape: 'round',
  background: 'color-mix(in srgb, var(--dsw-alias-label-primary) 4%, var(--dsw-specific-input-major))',
  boxShadow: 'inset 0 0 0 1px var(--dsw-alias-border-l1)',
  minWidth: 0,
  maxWidth: '100%',
  fontSize: 11.5,
  lineHeight: '20px',
  fontVariantNumeric: 'tabular-nums',
  color: 'var(--dsw-alias-label-tertiary)',
}

const PILL_BUTTON_STYLE: Record<string, string | number> = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 5,
  height: 20,
  padding: '0 7px',
  border: 'none',
  borderRadius: 999,
  cornerShape: 'round',
  background: 'transparent',
  color: 'inherit',
  font: 'inherit',
  lineHeight: 'inherit',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  transition: 'background-color 120ms ease, color 120ms ease',
}

const PILL_HOVER_STYLE: Record<string, string | number> = {
  ...PILL_BUTTON_STYLE,
  background: 'var(--dsw-alias-interactive-bg-hover)',
  color: 'var(--dsw-alias-label-primary)',
}

const PILL_ACTIVE_STYLE: Record<string, string | number> = {
  ...PILL_BUTTON_STYLE,
  background: 'var(--dsw-alias-interactive-bg-hover)',
  color: 'var(--dsw-static-deepseek-500)',
}

const PILL_STATIC_STYLE: Record<string, string | number> = {
  ...PILL_BUTTON_STYLE,
  cursor: 'default',
}

const MICRO_SEP_STYLE: Record<string, string | number> = {
  flex: 'none',
  width: 1,
  height: 10,
  margin: '0 1px',
  background: 'var(--dsw-alias-border-l1)',
}

const POPOVER_STYLE: Record<string, string | number> = {
  position: 'absolute',
  bottom: 'calc(100% + 10px)',
  left: '50%',
  transform: 'translateX(-50%)',
  zIndex: 1100,
  boxSizing: 'border-box',
  minWidth: 224,
  maxWidth: 'min(320px, calc(100vw - 24px))',
  padding: '12px 14px',
  border: '0',
  borderRadius: 'var(--dsw-radius-lg)',
  background: 'var(--dsw-specific-menu)',
  backdropFilter: 'var(--dsw-menu-backdrop-filter)',
  '--dsw-elevation-stroke-color': 'var(--dsw-alias-border-l1)',
  boxShadow: 'var(--dsw-elevation-prominent)',
  color: 'var(--dsw-alias-label-secondary)',
  fontSize: 12,
  lineHeight: '18px',
  cursor: 'default',
}

const POPOVER_HEADER_STYLE: Record<string, string | number> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  paddingBottom: 6,
  marginBottom: 6,
  borderBottom: '1px solid var(--dsw-alias-border-l1)',
}

const POPOVER_ROW_STYLE: Record<string, string | number> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 14,
  padding: '2px 0',
}

const RING_RADIUS = 5.5
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

function gaugeIcon(r: ReactSurface): unknown {
  return r.createElement(
    'svg',
    { viewBox: '0 0 16 16', width: 12, height: 12, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', style: { opacity: 0.78, flex: 'none' }, 'aria-hidden': true },
    r.createElement('path', { d: 'M3.1 12.2A6 6 0 1 1 12.9 12.2' }),
    r.createElement('path', { d: 'M8 8.5l2.6-2.6' }),
  )
}

function databaseIcon(r: ReactSurface): unknown {
  return r.createElement(
    'svg',
    { viewBox: '0 0 16 16', width: 12, height: 12, fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, style: { opacity: 0.78, flex: 'none' }, 'aria-hidden': true },
    r.createElement('ellipse', { cx: 8, cy: 4, rx: 4.8, ry: 1.8 }),
    r.createElement('path', { d: 'M3.2 4v8c0 1 2.15 1.8 4.8 1.8s4.8-.8 4.8-1.8V4' }),
    r.createElement('path', { d: 'M3.2 8c0 1 2.15 1.8 4.8 1.8s4.8-.8 4.8-1.8' }),
  )
}

function ringIcon(r: ReactSurface, percent: number, colorVar: string): unknown {
  return r.createElement(
    'svg',
    { viewBox: '0 0 14 14', width: 12, height: 12, style: { flex: 'none' }, 'aria-hidden': true },
    r.createElement('circle', {
      cx: 7,
      cy: 7,
      r: RING_RADIUS,
      fill: 'none',
      stroke: 'var(--dsw-alias-border-l2)',
      strokeWidth: 2,
    }),
    r.createElement('circle', {
      cx: 7,
      cy: 7,
      r: RING_RADIUS,
      fill: 'none',
      stroke: `var(${colorVar})`,
      strokeWidth: 2,
      strokeLinecap: 'round',
      strokeDasharray: `${(RING_CIRCUMFERENCE * percent) / 100} ${RING_CIRCUMFERENCE}`,
      transform: 'rotate(-90 7 7)',
      style: { transition: 'stroke-dasharray 240ms ease, stroke 180ms ease' },
    }),
  )
}

function pillLabel(r: ReactSurface, primary: string, secondary?: string): unknown {
  if (secondary === undefined) return r.createElement('span', null, primary)
  return r.createElement(
    'span',
    null,
    primary,
    r.createElement('span', { style: { opacity: 0.45, margin: '0 3px' }, 'aria-hidden': true }, '·'),
    secondary,
  )
}

function renderPopover(
  r: ReactSurface,
  title: string,
  badge: string,
  rows: readonly StatDetailRow[],
  segments?: readonly { readonly key: string; readonly width: number; readonly colorVar?: string }[],
): unknown {
  return r.createElement(
    'div',
    {
      role: 'dialog',
      'aria-label': title,
      'data-moonset-stats-popover': '',
      style: POPOVER_STYLE,
      onClick: (e: { stopPropagation?: () => void }) => { e.stopPropagation?.() },
    },
    r.createElement(
      'div',
      { style: POPOVER_HEADER_STYLE },
      r.createElement('span', { style: { fontWeight: 500, color: 'var(--dsw-alias-label-primary)' } }, title),
      r.createElement('span', { style: { fontWeight: 500, color: 'var(--dsw-alias-label-primary)', whiteSpace: 'nowrap' } }, badge),
    ),
    segments !== undefined
      ? r.createElement(
          'div',
          {
            style: {
              display: 'flex',
              gap: 1,
              height: 4,
              marginBottom: 8,
              borderRadius: 999,
              background: 'var(--dsw-alias-interactive-bg-hover)',
              overflow: 'hidden',
            },
          },
          ...segments.map((seg) =>
            r.createElement('div', {
              key: seg.key,
              style: {
                flex: 'none',
                minWidth: 2,
                height: '100%',
                width: `${seg.width}%`,
                background: seg.colorVar ? `var(${seg.colorVar})` : 'var(--dsw-alias-label-tertiary)',
              },
            }),
          ),
        )
      : null,
    r.createElement(
      'div',
      null,
      ...rows.map((row) =>
        r.createElement(
          'div',
          { key: row.label, style: POPOVER_ROW_STYLE },
          r.createElement(
            'span',
            { style: { display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--dsw-alias-label-secondary)' } },
            row.swatchVar === undefined
              ? null
              : r.createElement('span', {
                  'aria-hidden': true,
                  style: {
                    display: 'inline-block',
                    width: 8,
                    height: 8,
                    borderRadius: 2,
                    background: `var(${row.swatchVar})`,
                  },
                }),
            row.label,
          ),
          r.createElement('span', { style: { color: 'var(--dsw-alias-label-primary)', whiteSpace: 'nowrap' } }, row.value),
        ),
      ),
    ),
  )
}

/**
 * Native inline composer stats pills rendered inside `conversation.input.right`.
 * Only renders while a Moonset theme + glass material is enabled; when off,
 * returns `null` and lets the host's bottom `[data-composer-dock]` stay visible.
 */
export function MoonsetComposerStats(props: MoonsetComposerStatsProps): unknown {
  const r = react()
  const [active, setActive] = r.useState<boolean>(props.isActive())
  const [open, setOpen] = r.useState<StatKind | null>(null)
  const [hovered, setHovered] = r.useState<StatKind | null>(null)
  const rootRef = r.useRef<HTMLElement | null>(null)

  // Unconditional hook calls before any early return (Rules of Hooks).
  const stats = asSessionStats(props.useProjection?.('sessionStats'))
  const usage = asTokenUsage(props.useProjection?.('tokenUsage'))
  const pressure = asContextPressure(props.useProjection?.('contextPressure'))
  const breakdown = asContextBreakdown(props.useProjection?.('contextBreakdown'))

  r.useEffect(() => {
    setActive(props.isActive())
    return props.subscribe(() => {
      setActive(props.isActive())
    })
  }, [props.isActive, props.subscribe])

  r.useEffect(() => {
    if (!active && open !== null) setOpen(null)
    if (!active && hovered !== null) setHovered(null)
  }, [active, open, hovered])

  // Dismiss popover on Escape or outside pointerdown; zero listeners while closed.
  r.useEffect(() => {
    if (!active || open === null || typeof document === 'undefined') return
    const onKeyDown = (event: { key?: string }): void => {
      if (event.key === 'Escape') setOpen(null)
    }
    const onPointerDown = (event: { target: EventTarget | null }): void => {
      const root = rootRef.current
      const target = event.target
      if (root !== null && target !== null && typeof (root as { contains?: unknown }).contains === 'function') {
        if ((root as { contains: (node: unknown) => boolean }).contains(target)) return
      }
      setOpen(null)
    }
    document.addEventListener('keydown', onKeyDown as EventListener)
    document.addEventListener('pointerdown', onPointerDown as EventListener, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown as EventListener)
      document.removeEventListener('pointerdown', onPointerDown as EventListener, true)
    }
  }, [active, open])

  const model = deriveInlineStatsModel({
    active,
    stats,
    usage,
    pressure,
    breakdown,
    labels: props.getLabels(),
  })
  if (model === null) return null

  const toggle = (kind: StatKind): void => {
    setOpen(open === kind ? null : kind)
  }

  const pillStyle = (kind: StatKind): Record<string, string | number> =>
    open === kind ? PILL_ACTIVE_STYLE : hovered === kind ? PILL_HOVER_STYLE : PILL_BUTTON_STYLE

  const items: unknown[] = []
  const pushPill = (key: string, node: unknown): void => {
    if (items.length > 0) {
      items.push(r.createElement('span', { key: `sep-${key}`, 'aria-hidden': true, style: MICRO_SEP_STYLE }))
    }
    items.push(node)
  }

  if (model.activity !== undefined) {
    const act = model.activity
    pushPill(
      'activity',
      act.detail === undefined
        ? r.createElement(
            'span',
            { key: 'activity', 'data-moonset-stat': 'activity', style: PILL_STATIC_STYLE },
            gaugeIcon(r),
            pillLabel(r, act.primary, act.secondary),
          )
        : r.createElement(
            'button',
            {
              key: 'activity',
              type: 'button',
              'data-moonset-stat': 'activity',
              'aria-haspopup': 'dialog',
              'aria-expanded': open === 'activity',
              'aria-label': `${act.detail.title}: ${act.summary}`,
              style: pillStyle('activity'),
              onMouseEnter: () => { setHovered('activity') },
              onMouseLeave: () => { if (hovered === 'activity') setHovered(null) },
              onClick: () => { toggle('activity') },
            },
            gaugeIcon(r),
            pillLabel(r, act.primary, act.secondary),
          ),
    )
  }

  if (model.usage !== undefined) {
    const usg = model.usage
    pushPill(
      'usage',
      r.createElement(
        'button',
        {
          key: 'usage',
          type: 'button',
          'data-moonset-stat': 'usage',
          'aria-haspopup': 'dialog',
          'aria-expanded': open === 'usage',
          'aria-label': `${usg.detail.title}: ${usg.summary}`,
          style: pillStyle('usage'),
          onMouseEnter: () => { setHovered('usage') },
          onMouseLeave: () => { if (hovered === 'usage') setHovered(null) },
          onClick: () => { toggle('usage') },
        },
        databaseIcon(r),
        pillLabel(r, usg.primary, usg.secondary),
      ),
    )
  }

  if (model.context !== undefined) {
    const ctxModel = model.context
    pushPill(
      'context',
      r.createElement(
        'button',
        {
          key: 'context',
          type: 'button',
          'data-moonset-stat': 'context',
          'aria-haspopup': 'dialog',
          'aria-expanded': open === 'context',
          'aria-label': `${ctxModel.detail.title}: ${ctxModel.summary}`,
          style: pillStyle('context'),
          onMouseEnter: () => { setHovered('context') },
          onMouseLeave: () => { if (hovered === 'context') setHovered(null) },
          onClick: () => { toggle('context') },
        },
        ringIcon(r, ctxModel.percent, ctxModel.colorVar),
        pillLabel(r, ctxModel.summary),
      ),
    )
  }

  return r.createElement(
    'span',
    { ref: rootRef, 'data-moonset-inline-stats': '', style: CLUSTER_STYLE },
    ...items,
    open === 'activity' && model.activity?.detail !== undefined
      ? renderPopover(
          r,
          model.activity.detail.title,
          model.activity.detail.badge,
          model.activity.detail.rows,
        )
      : null,
    open === 'usage' && model.usage !== undefined
      ? renderPopover(
          r,
          model.usage.detail.title,
          model.usage.detail.badge,
          model.usage.detail.rows,
        )
      : null,
    open === 'context' && model.context !== undefined
      ? renderPopover(
          r,
          model.context.detail.title,
          model.context.detail.badge,
          model.context.detail.rows,
          model.context.detail.segments,
        )
      : null,
  )
}
