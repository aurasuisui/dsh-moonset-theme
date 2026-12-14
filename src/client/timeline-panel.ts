/**
 * Moonset Timeline section for DSH 0.3.0's Session Panel (`conversation.session.panel.section`).
 *
 * Uses the exact same lazy `require('react')` + `createElement` seam as
 * `composer-stats.ts` (zero JSX syntax, zero `@types/react`, zero
 * `@deepseek-ai/*` value imports), keeping `tsdown.client.ts`'s bundle-purity
 * gate and `coexist-check.mjs`'s module-table audit clean (`react` only).
 *
 * Reads the official `timeline` session projection via `props.useProjection('timeline')`
 * and renders a clean, Antigravity-inspired summary of the active task tree and
 * periodic interval reports (with expandable earlier reports), plus one-click
 * navigation to the right-sidebar Timeline tab.
 */

/** Official list slot inside DSH 0.3.0's Session Panel. */
export const MOONSET_TIMELINE_PANEL_SLOT = 'conversation.session.panel.section' as const

/** Slot entry identity under `conversation.session.panel.section`. */
export const MOONSET_TIMELINE_PANEL_ID = 'moonset-timeline-panel' as const

export type TimelineTaskStatus = 'pending' | 'active' | 'paused' | 'blocked' | 'done' | 'retired'

export interface TimelineTaskReading {
  readonly id: string
  readonly parent: string | null
  readonly title: string
  readonly status: TimelineTaskStatus
  readonly done?: readonly [number, number]
  readonly timeShare?: number
  readonly priority?: string | null
}

export interface TimelineTreeReading {
  readonly id: string
  readonly title: string
  readonly tasks: readonly TimelineTaskReading[]
  readonly createdAt?: number
  readonly lastTaskUpdate?: number
}

export interface TimelineReportSummaryReading {
  readonly progress: readonly string[]
  readonly uncertainties: readonly string[]
  readonly userActions: readonly string[]
}

export interface TimelineReportReading {
  readonly id: string
  readonly level: number
  readonly start: number
  readonly end: number
  readonly createdAt?: number
  readonly source?: 'model' | 'no-activity'
  readonly summary: TimelineReportSummaryReading
}

export interface TimelineViewReading {
  readonly trees?: readonly TimelineTreeReading[]
  readonly activeTreeId?: string | null
  readonly reports?: readonly TimelineReportReading[]
  readonly error?: string | null
}

export interface TimelinePanelLabels {
  readonly sectionTitle: string
  readonly openFull: string
  readonly tasks: string
  readonly reports: string
  readonly showTasks: string
  readonly hideTasks: string
  readonly showReport: string
  readonly hideReport: string
  readonly showEarlier: string
  readonly hideEarlier: string
  readonly progress: string
  readonly uncertainties: string
  readonly userActions: string
  readonly noActivity: string
  readonly statusDone: string
  readonly statusActive: string
  readonly statusBlocked: string
  readonly statusPaused: string
  readonly statusPending: string
}

export interface MoonsetTimelinePanelProps {
  readonly sessionId?: string
  readonly isActive: () => boolean
  readonly subscribe: (listener: () => void) => () => void
  readonly getLabels: () => TimelinePanelLabels
  readonly useProjection?: (key: string) => unknown
  readonly openTimeline?: (sessionId?: string) => void
  readonly dismissOverlay?: () => void
}

export interface TimelineTaskRowModel {
  readonly id: string
  readonly title: string
  readonly status: Exclude<TimelineTaskStatus, 'retired'>
  readonly depth: number
  readonly progressPercent: number
}

export interface TimelineTreeSummary {
  readonly id: string
  readonly title: string
  readonly progressPercent: number
  readonly segments: {
    readonly done: number
    readonly active: number
    readonly blocked: number
    readonly pending: number
  }
  readonly doneCount: number
  readonly totalCount: number
  readonly activeCount: number
  readonly blockedCount: number
  readonly tasks: readonly TimelineTaskRowModel[]
}

export interface TimelineReportItemModel {
  readonly id: string
  readonly level: number
  readonly timeRange: string
  readonly source: 'model' | 'no-activity'
  readonly progress: readonly string[]
  readonly uncertainties: readonly string[]
  readonly userActions: readonly string[]
}

export interface TimelineReportsSummary {
  readonly count: number
  readonly latest: TimelineReportItemModel
  readonly earlier: readonly TimelineReportItemModel[]
}

export interface TimelinePanelModel {
  readonly tree?: TimelineTreeSummary
  readonly reports?: TimelineReportsSummary
  readonly error?: string
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, value))
}

function taskProgressFraction(task: TimelineTaskReading): number {
  if (task.status === 'done') return 1
  const pair = task.done
  if (Array.isArray(pair) && pair.length >= 2 && typeof pair[0] === 'number' && typeof pair[1] === 'number' && pair[1] > 0) {
    return clamp01(pair[0] / pair[1])
  }
  return 0
}

/**
 * Derive weighted overall progress, segmented percentages, and an indented
 * non-retired task list for one Timeline tree.
 */
export function summarizeTimelineTree(tree: TimelineTreeReading): TimelineTreeSummary {
  const liveTasks = tree.tasks.filter(
    (task): task is TimelineTaskReading & { status: Exclude<TimelineTaskStatus, 'retired'> } =>
      task.status !== 'retired',
  )

  const byId = new Map(liveTasks.map((task) => [task.id, task]))
  const childrenMap = new Map<string | null, (TimelineTaskReading & { status: Exclude<TimelineTaskStatus, 'retired'> })[]>()
  for (const task of liveTasks) {
    const parentKey = task.parent !== null && byId.has(task.parent) ? task.parent : null
    const bucket = childrenMap.get(parentKey)
    if (bucket === undefined) {
      childrenMap.set(parentKey, [task])
    } else {
      bucket.push(task)
    }
  }

  // Leaf tasks carry the work weight; fall back to all live tasks if none are leaves.
  const parentsWithChildren = new Set<string>()
  for (const [parentKey] of childrenMap) {
    if (parentKey !== null) parentsWithChildren.add(parentKey)
  }
  const weightedTasks = liveTasks.filter((task) => !parentsWithChildren.has(task.id))
  const pool = weightedTasks.length > 0 ? weightedTasks : liveTasks

  let totalWeight = 0
  let doneWeight = 0
  let activeWeight = 0
  let blockedWeight = 0
  let pendingWeight = 0

  for (const task of pool) {
    const weight = typeof task.timeShare === 'number' && task.timeShare > 0 ? task.timeShare : 1
    const fraction = taskProgressFraction(task)
    totalWeight += weight
    if (task.status === 'done') {
      doneWeight += weight
    } else if (task.status === 'active') {
      doneWeight += weight * fraction
      activeWeight += weight * (1 - fraction)
    } else if (task.status === 'blocked') {
      doneWeight += weight * fraction
      blockedWeight += weight * (1 - fraction)
    } else {
      doneWeight += weight * fraction
      pendingWeight += weight * (1 - fraction)
    }
  }

  const denom = totalWeight > 0 ? totalWeight : 1
  const donePct = Math.round((doneWeight / denom) * 1000) / 10
  const activePct = Math.round((activeWeight / denom) * 1000) / 10
  const blockedPct = Math.round((blockedWeight / denom) * 1000) / 10
  const pendingPct = Math.max(0, Math.round((100 - donePct - activePct - blockedPct) * 10) / 10)

  const ordered: TimelineTaskRowModel[] = []
  const visited = new Set<string>()
  const visit = (parentKey: string | null, depth: number) => {
    const children = childrenMap.get(parentKey)
    if (children === undefined) return
    for (const child of children) {
      if (visited.has(child.id)) continue
      visited.add(child.id)
      ordered.push({
        id: child.id,
        title: child.title,
        status: child.status,
        depth,
        progressPercent: Math.round(taskProgressFraction(child) * 100),
      })
      visit(child.id, depth + 1)
    }
  }
  visit(null, 0)

  const doneCount = liveTasks.filter((task) => task.status === 'done').length
  const activeCount = liveTasks.filter((task) => task.status === 'active').length
  const blockedCount = liveTasks.filter((task) => task.status === 'blocked').length

  return {
    id: tree.id,
    title: tree.title,
    progressPercent: Math.round((doneWeight / denom) * 100),
    segments: {
      done: donePct,
      active: activePct,
      blocked: blockedPct,
      pending: pendingPct,
    },
    doneCount,
    totalCount: liveTasks.length,
    activeCount,
    blockedCount,
    tasks: ordered,
  }
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`
}

function formatClock(ms: number): string {
  if (!Number.isFinite(ms)) return '--:--'
  const d = new Date(ms)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

/** Format a report interval `[start, end]` as `HH:MM–HH:MM` (or single `HH:MM`). */
export function formatReportTimeRange(start: number, end: number): string {
  const s = formatClock(start)
  const e = formatClock(end)
  return s === e ? s : `${s}–${e}`
}

/**
 * Sort Timeline reports newest-first and extract the latest summary plus all
 * earlier reports for on-demand expansion.
 */
export function summarizeTimelineReports(
  reports: readonly TimelineReportReading[],
): TimelineReportsSummary | undefined {
  if (reports.length === 0) return undefined
  const sorted = [...reports].sort((a, b) => {
    if (b.end !== a.end) return b.end - a.end
    return (b.createdAt ?? b.start) - (a.createdAt ?? a.start)
  })
  const toItem = (report: TimelineReportReading): TimelineReportItemModel => ({
    id: report.id,
    level: report.level,
    timeRange: formatReportTimeRange(report.start, report.end),
    source: report.source ?? 'model',
    progress: Array.isArray(report.summary?.progress) ? report.summary.progress : [],
    uncertainties: Array.isArray(report.summary?.uncertainties) ? report.summary.uncertainties : [],
    userActions: Array.isArray(report.summary?.userActions) ? report.summary.userActions : [],
  })
  const items = sorted.map(toItem)
  return {
    count: items.length,
    latest: items[0],
    earlier: items.slice(1),
  }
}

function asTimelineView(raw: unknown): TimelineViewReading | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined
  return raw as TimelineViewReading
}

/**
 * Build the Session Panel view model from a raw `timeline` projection.
 * Returns `null` when there is neither an active tree, a report, nor an error,
 * so the Session Panel hides the section automatically.
 */
export function buildTimelinePanelModel(raw: unknown): TimelinePanelModel | null {
  const view = asTimelineView(raw)
  if (view === undefined) return null

  const trees = Array.isArray(view.trees) ? view.trees : []
  const activeTree =
    (typeof view.activeTreeId === 'string'
      ? trees.find((tree) => tree.id === view.activeTreeId)
      : undefined) ?? trees[0]

  const tree = activeTree !== undefined ? summarizeTimelineTree(activeTree) : undefined
  const reports = Array.isArray(view.reports) ? summarizeTimelineReports(view.reports) : undefined
  const error = typeof view.error === 'string' && view.error.trim() !== '' ? view.error.trim() : undefined

  if (tree === undefined && reports === undefined && error === undefined) {
    return null
  }
  return {
    ...(tree === undefined ? {} : { tree }),
    ...(reports === undefined ? {} : { reports }),
    ...(error === undefined ? {} : { error }),
  }
}

interface ReactSurface {
  createElement(type: unknown, props?: Record<string, unknown> | null, ...children: unknown[]): unknown
  useState<T>(initial: T): [T, (next: T | ((prev: T) => T)) => void]
  useEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void
}

let cachedReact: ReactSurface | null = null

function requireReact(): ReactSurface | null {
  if (cachedReact !== null) return cachedReact
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react') as ReactSurface
    if (mod && typeof mod.createElement === 'function' && typeof mod.useState === 'function') {
      cachedReact = mod
      return mod
    }
  } catch {
    // No React runtime available in bare node test contexts.
  }
  return null
}

const PROGRESS_DONE_GRADIENT =
  'linear-gradient(90deg, var(--dsw-static-deepseek-500) 0%, var(--dsw-static-violet-400) 52%, var(--dsw-static-amber-500) 100%)'

const ROOT_STYLE: Record<string, string | number> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  fontSize: 12,
  lineHeight: '17px',
  color: 'var(--dsw-alias-label-primary)',
  fontVariantNumeric: 'tabular-nums',
}

const BLOCK_STYLE: Record<string, string | number> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  padding: '2px 0',
}

const DIVIDED_BLOCK_STYLE: Record<string, string | number> = {
  ...BLOCK_STYLE,
  paddingTop: 10,
  borderTop: '1px solid var(--dsw-alias-border-l1)',
}

const HEADER_ROW_STYLE: Record<string, string | number> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 6,
  minWidth: 0,
}

const TITLE_STYLE: Record<string, string | number> = {
  fontWeight: 500,
  fontSize: 12,
  color: 'var(--dsw-alias-label-primary)',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  minWidth: 0,
  flex: 1,
}

const NEUTRAL_PILL_STYLE: Record<string, string | number> = {
  flex: 'none',
  padding: '1px 6px',
  borderRadius: 999,
  fontSize: 11,
  lineHeight: '15px',
  fontWeight: 500,
  color: 'var(--dsw-alias-label-secondary)',
  background: 'color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent)',
}

const META_COUNT_STYLE: Record<string, string | number> = {
  flex: 'none',
  fontSize: 11,
  color: 'var(--dsw-alias-label-tertiary)',
}

const ACTION_BTN_STYLE: Record<string, string | number> = {
  flex: 'none',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 22,
  height: 22,
  padding: 0,
  border: '1px solid var(--dsw-alias-border-l1)',
  borderRadius: 'var(--dsw-radius-sm)',
  background: 'transparent',
  color: 'var(--dsw-alias-label-secondary)',
  cursor: 'pointer',
}

const PROGRESS_TRACK_STYLE: Record<string, string | number> = {
  display: 'flex',
  width: '100%',
  height: 8,
  borderRadius: 999,
  overflow: 'hidden',
  backgroundColor: 'color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent)',
  backgroundImage:
    'radial-gradient(circle, color-mix(in srgb, var(--dsw-alias-label-tertiary) 32%, transparent) 1px, transparent 1.2px)',
  backgroundSize: '10px 8px',
  backgroundPosition: '2px center',
  boxShadow: 'inset 0 0 0 1px var(--dsw-alias-border-l1)',
}

const LIST_STYLE: Record<string, string | number> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 5,
  margin: 0,
  padding: '2px 0 0',
  listStyle: 'none',
}

const LINK_TOGGLE_STYLE: Record<string, string | number> = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  alignSelf: 'flex-start',
  padding: '2px 0',
  border: 'none',
  background: 'transparent',
  color: 'var(--dsw-alias-label-secondary)',
  fontSize: 11,
  fontWeight: 500,
  cursor: 'pointer',
}

const EARLIER_ROW_BTN_STYLE: Record<string, string | number> = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  width: '100%',
  padding: '4px 6px',
  border: 'none',
  borderRadius: 'var(--dsw-radius-sm)',
  background: 'transparent',
  color: 'var(--dsw-alias-label-secondary)',
  fontSize: 11,
  lineHeight: '16px',
  textAlign: 'start',
  cursor: 'pointer',
}

const ERROR_STYLE: Record<string, string | number> = {
  padding: '7px 10px',
  borderRadius: 'var(--dsw-radius-sm)',
  border: '1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, transparent)',
  background: 'color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent)',
  color: 'var(--dsw-alias-state-error-primary)',
  fontSize: 11,
}

function openIcon(r: ReactSurface): unknown {
  return r.createElement(
    'svg',
    { viewBox: '0 0 16 16', width: 11, height: 11, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
    r.createElement('path', { d: 'M6 4h6v6' }),
    r.createElement('path', { d: 'M12 4L5 11' }),
  )
}

function chevronIcon(r: ReactSurface, expanded: boolean): unknown {
  return r.createElement(
    'svg',
    {
      viewBox: '0 0 16 16',
      width: 11,
      height: 11,
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.5,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      style: { flex: 'none', transform: expanded ? 'rotate(90deg)' : undefined },
      'aria-hidden': true,
    },
    r.createElement('path', { d: 'M6 3.5L10.5 8 6 12.5' }),
  )
}

function taskStatusIcon(r: ReactSurface, status: TimelineTaskRowModel['status']): unknown {
  if (status === 'done') {
    return r.createElement(
      'svg',
      { viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', stroke: 'var(--dsw-alias-label-tertiary)', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', style: { flex: 'none' }, 'aria-hidden': true },
      r.createElement('circle', { cx: 8, cy: 8, r: 6 }),
      r.createElement('path', { d: 'M5.4 8.2l1.8 1.8 3.5-3.8' }),
    )
  }
  if (status === 'active') {
    return r.createElement(
      'svg',
      { viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', style: { flex: 'none' }, 'aria-hidden': true },
      r.createElement('circle', { cx: 8, cy: 8, r: 5.5, stroke: 'var(--dsw-static-violet-400)', strokeWidth: 1.4 }),
      r.createElement('circle', { cx: 8, cy: 8, r: 2.5, fill: 'var(--dsw-static-violet-400)' }),
    )
  }
  if (status === 'blocked') {
    return r.createElement(
      'svg',
      { viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', style: { flex: 'none' }, 'aria-hidden': true },
      r.createElement('circle', { cx: 8, cy: 8, r: 5.5, stroke: 'var(--dsw-static-amber-500)', strokeWidth: 1.4 }),
      r.createElement('circle', { cx: 8, cy: 8, r: 2.5, fill: 'var(--dsw-static-amber-500)' }),
    )
  }
  return r.createElement(
    'svg',
    { viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', style: { flex: 'none' }, 'aria-hidden': true },
    r.createElement('circle', { cx: 8, cy: 8, r: 5.5, stroke: 'var(--dsw-alias-label-tertiary)', strokeWidth: 1.3 }),
  )
}

function renderReportBody(
  r: ReactSurface,
  report: TimelineReportItemModel,
  labels: TimelinePanelLabels,
  showAllProgress: boolean,
): unknown[] {
  const nodes: unknown[] = []
  const progressItems = showAllProgress ? report.progress : report.progress.slice(0, 2)

  if (progressItems.length > 0) {
    nodes.push(
      r.createElement(
        'ul',
        { key: 'progress', style: { ...LIST_STYLE, gap: 4 } },
        ...progressItems.map((line, index) =>
          r.createElement(
            'li',
            {
              key: index,
              style: {
                color: 'var(--dsw-alias-label-secondary)',
                fontSize: 11.5,
                lineHeight: '16px',
                paddingLeft: 8,
                borderInlineStart: '2px solid color-mix(in srgb, var(--dsw-static-deepseek-500) 55%, var(--dsw-alias-border-l2))',
              },
            },
            line,
          ),
        ),
      ),
    )
  } else if (report.source === 'no-activity') {
    nodes.push(
      r.createElement(
        'div',
        { key: 'no-activity', style: { fontSize: 11, color: 'var(--dsw-alias-label-tertiary)' } },
        labels.noActivity,
      ),
    )
  }

  if (showAllProgress) {
    if (report.uncertainties.length > 0) {
      nodes.push(
        r.createElement(
          'div',
          { key: 'uncertainties', style: { display: 'flex', flexDirection: 'column', gap: 2 } },
          r.createElement('span', { style: { fontSize: 10.5, fontWeight: 600, color: 'var(--dsw-static-amber-500)' } }, labels.uncertainties),
          ...report.uncertainties.map((item, idx) =>
            r.createElement(
              'div',
              {
                key: idx,
                style: {
                  fontSize: 11,
                  color: 'var(--dsw-alias-label-secondary)',
                  paddingLeft: 8,
                  borderInlineStart: '2px solid var(--dsw-static-amber-500)',
                },
              },
              item,
            ),
          ),
        ),
      )
    }
    if (report.userActions.length > 0) {
      nodes.push(
        r.createElement(
          'div',
          { key: 'actions', style: { display: 'flex', flexDirection: 'column', gap: 2 } },
          r.createElement('span', { style: { fontSize: 10.5, fontWeight: 600, color: 'var(--dsw-static-violet-400)' } }, labels.userActions),
          ...report.userActions.map((item, idx) =>
            r.createElement(
              'div',
              {
                key: idx,
                style: {
                  fontSize: 11,
                  color: 'var(--dsw-alias-label-secondary)',
                  paddingLeft: 8,
                  borderInlineStart: '2px solid var(--dsw-static-violet-400)',
                },
              },
              item,
            ),
          ),
        ),
      )
    }
  }
  return nodes
}

/**
 * Session Panel section rendering the active Timeline task tree & periodic
 * reports with a clean Antigravity-inspired Moonset look.
 */
export function MoonsetTimelinePanel(props: MoonsetTimelinePanelProps): unknown {
  const r = requireReact()
  if (r === null) return null

  const [, setTick] = r.useState(0)
  const [tasksExpanded, setTasksExpanded] = r.useState<boolean | null>(null)
  const [latestExpanded, setLatestExpanded] = r.useState(false)
  const [earlierOpen, setEarlierOpen] = r.useState(false)
  const [expandedReportIds, setExpandedReportIds] = r.useState<Record<string, boolean>>({})

  r.useEffect(() => {
    return props.subscribe(() => {
      setTick((n) => n + 1)
    })
  }, [props.subscribe])

  const rawView = typeof props.useProjection === 'function' ? props.useProjection('timeline') : undefined
  if (!props.isActive()) return null

  const model = buildTimelinePanelModel(rawView)
  if (model === null) return null

  const labels = props.getLabels()
  const handleOpenTimeline = () => {
    props.openTimeline?.(props.sessionId)
    props.dismissOverlay?.()
  }

  const children: unknown[] = []

  if (model.tree !== undefined) {
    const tree = model.tree
    const showTasks = tasksExpanded ?? tree.tasks.length <= 6

    const segmentNodes: unknown[] = []
    if (tree.segments.done > 0) {
      segmentNodes.push(r.createElement('span', {
        key: 'done',
        'data-part': 'done',
        style: {
          width: `${tree.segments.done}%`,
          height: '100%',
          background: PROGRESS_DONE_GRADIENT,
          borderRadius: 999,
        },
      }))
    }
    if (tree.segments.active > 0) {
      segmentNodes.push(r.createElement('span', {
        key: 'active',
        'data-part': 'active',
        style: {
          width: `${tree.segments.active}%`,
          height: '100%',
          background: 'color-mix(in srgb, var(--dsw-static-violet-400) 45%, transparent)',
        },
      }))
    }
    if (tree.segments.blocked > 0) {
      segmentNodes.push(r.createElement('span', {
        key: 'blocked',
        'data-part': 'blocked',
        style: {
          width: `${tree.segments.blocked}%`,
          height: '100%',
          background: 'var(--dsw-static-amber-500)',
        },
      }))
    }
    if (tree.segments.pending > 0) {
      segmentNodes.push(r.createElement('span', {
        key: 'pending',
        'data-part': 'pending',
        style: { width: `${tree.segments.pending}%`, height: '100%', background: 'transparent' },
      }))
    }

    const treeCardChildren: unknown[] = [
      r.createElement(
        'div',
        { key: 'head', style: HEADER_ROW_STYLE },
        r.createElement('span', { style: TITLE_STYLE, title: tree.title }, tree.title),
        r.createElement('span', { style: META_COUNT_STYLE }, `${tree.doneCount}/${tree.totalCount}`),
        r.createElement('span', { style: NEUTRAL_PILL_STYLE }, `${tree.progressPercent}%`),
        r.createElement(
          'button',
          {
            type: 'button',
            'data-moonset-timeline-open': 'tree',
            title: labels.openFull,
            'aria-label': labels.openFull,
            style: ACTION_BTN_STYLE,
            onClick: handleOpenTimeline,
          },
          openIcon(r),
        ),
      ),
      r.createElement(
        'div',
        {
          key: 'bar',
          role: 'progressbar',
          'aria-label': labels.tasks,
          'aria-valuemin': 0,
          'aria-valuemax': 100,
          'aria-valuenow': tree.progressPercent,
          'data-moonset-timeline-progress': '',
          style: PROGRESS_TRACK_STYLE,
        },
        ...segmentNodes,
      ),
    ]

    if (tree.tasks.length > 0) {
      if (showTasks) {
        treeCardChildren.push(
          r.createElement(
            'ul',
            { key: 'list', style: LIST_STYLE },
            ...tree.tasks.map((task) =>
              r.createElement(
                'li',
                {
                  key: task.id,
                  'data-status': task.status,
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    gap: 7,
                    paddingLeft: Math.min(task.depth, 3) * 12,
                    minWidth: 0,
                  },
                },
                taskStatusIcon(r, task.status),
                r.createElement(
                  'span',
                  {
                    title: task.title,
                    style: {
                      flex: 1,
                      minWidth: 0,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      color: task.status === 'done' ? 'var(--dsw-alias-label-secondary)' : 'var(--dsw-alias-label-primary)',
                    },
                  },
                  task.title,
                ),
                task.status === 'active' && task.progressPercent > 0
                  ? r.createElement('span', { style: { flex: 'none', fontSize: 10.5, color: 'var(--dsw-static-violet-400)' } }, `${task.progressPercent}%`)
                  : task.status === 'blocked'
                    ? r.createElement('span', { style: { flex: 'none', fontSize: 10.5, color: 'var(--dsw-static-amber-500)' } }, labels.statusBlocked)
                    : null,
              ),
            ),
          ),
        )
      }

      if (tree.tasks.length > 6 || tasksExpanded !== null) {
        treeCardChildren.push(
          r.createElement(
            'button',
            {
              key: 'toggle',
              type: 'button',
              'data-moonset-timeline-toggle': 'tasks',
              style: LINK_TOGGLE_STYLE,
              onClick: () => {
                setTasksExpanded(!showTasks)
              },
            },
            showTasks ? labels.hideTasks : `${labels.showTasks} (${tree.tasks.length})`,
          ),
        )
      }
    }

    children.push(
      r.createElement(
        'div',
        { key: 'tree', 'data-moonset-timeline-card': 'tree', style: BLOCK_STYLE },
        ...treeCardChildren,
      ),
    )
  }

  if (model.reports !== undefined) {
    const { count, latest, earlier } = model.reports
    const reportCardChildren: unknown[] = [
      r.createElement(
        'div',
        { key: 'head', style: HEADER_ROW_STYLE },
        r.createElement('span', { style: TITLE_STYLE }, labels.reports),
        r.createElement('span', { style: META_COUNT_STYLE }, latest.timeRange),
        r.createElement('span', { style: NEUTRAL_PILL_STYLE }, `${count}`),
        r.createElement(
          'button',
          {
            type: 'button',
            'data-moonset-timeline-open': 'reports',
            title: labels.openFull,
            'aria-label': labels.openFull,
            style: ACTION_BTN_STYLE,
            onClick: handleOpenTimeline,
          },
          openIcon(r),
        ),
      ),
      ...renderReportBody(r, latest, labels, latestExpanded),
    ]

    const hasLatestDetails =
      latest.progress.length > 2
      || latest.uncertainties.length > 0
      || latest.userActions.length > 0

    if (hasLatestDetails) {
      reportCardChildren.push(
        r.createElement(
          'button',
          {
            key: 'latest-toggle',
            type: 'button',
            'data-moonset-timeline-toggle': 'latest-report',
            style: LINK_TOGGLE_STYLE,
            onClick: () => {
              setLatestExpanded(!latestExpanded)
            },
          },
          latestExpanded ? labels.hideReport : labels.showReport,
        ),
      )
    }

    if (earlier.length > 0) {
      reportCardChildren.push(
        r.createElement(
          'button',
          {
            key: 'earlier-toggle',
            type: 'button',
            'data-moonset-timeline-toggle': 'earlier-reports',
            style: LINK_TOGGLE_STYLE,
            onClick: () => {
              setEarlierOpen(!earlierOpen)
            },
          },
          chevronIcon(r, earlierOpen),
          earlierOpen ? labels.hideEarlier : `${labels.showEarlier} (${earlier.length})`,
        ),
      )

      if (earlierOpen) {
        reportCardChildren.push(
          r.createElement(
            'div',
            {
              key: 'earlier-list',
              'data-moonset-timeline-earlier': '',
              style: {
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                paddingTop: 4,
                borderTop: '1px solid var(--dsw-alias-border-l1)',
              },
            },
            ...earlier.map((item) => {
              const isExpanded = expandedReportIds[item.id] === true
              return r.createElement(
                'div',
                {
                  key: item.id,
                  'data-moonset-timeline-report': item.id,
                  style: { display: 'flex', flexDirection: 'column', gap: 4 },
                },
                r.createElement(
                  'button',
                  {
                    type: 'button',
                    'data-moonset-timeline-report-toggle': item.id,
                    style: EARLIER_ROW_BTN_STYLE,
                    onClick: () => {
                      setExpandedReportIds((prev) => ({ ...prev, [item.id]: !isExpanded }))
                    },
                  },
                  chevronIcon(r, isExpanded),
                  r.createElement('span', { style: { flex: 'none', color: 'var(--dsw-alias-label-tertiary)' } }, item.timeRange),
                  r.createElement(
                    'span',
                    {
                      style: {
                        flex: 1,
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        color: 'var(--dsw-alias-label-secondary)',
                      },
                    },
                    item.progress[0] ?? labels.noActivity,
                  ),
                ),
                isExpanded
                  ? r.createElement(
                      'div',
                      { style: { paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 4 } },
                      ...renderReportBody(r, item, labels, true),
                    )
                  : null,
              )
            }),
          ),
        )
      }
    }

    children.push(
      r.createElement(
        'div',
        {
          key: 'reports',
          'data-moonset-timeline-card': 'reports',
          style: model.tree !== undefined ? DIVIDED_BLOCK_STYLE : BLOCK_STYLE,
        },
        ...reportCardChildren,
      ),
    )
  }

  if (model.error !== undefined) {
    children.push(
      r.createElement('div', { key: 'error', 'data-moonset-timeline-error': '', style: ERROR_STYLE }, model.error),
    )
  }

  return r.createElement(
    'section',
    { 'data-moonset-timeline-panel': '', style: ROOT_STYLE },
    ...children,
  )
}
