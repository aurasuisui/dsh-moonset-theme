// @vitest-environment node
/**
 * 0.1.16 Session Panel Timeline section (`conversation.session.panel.section`):
 * tree progress summarization, report sorting, view-model synthesis, React
 * element rendering (including expandable earlier reports), and `apply()` slot wiring.
 */
import { createRequire } from 'node:module'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

let stateValues: unknown[] = []
let stateCursor = 0
let setStateHook: ((idx: number, next: unknown) => void) | undefined

const fakeReact = {
  createElement(type: unknown, props: Record<string, unknown> | null, ...children: unknown[]) {
    return { type, props: props ?? {}, children }
  },
  useState<T>(initial: T): [T, (next: T | ((prev: T) => T)) => void] {
    const idx = stateCursor++
    if (!(idx in stateValues)) stateValues[idx] = initial
    const setter = (next: T | ((prev: T) => T)) => {
      const current = stateValues[idx] as T
      stateValues[idx] = typeof next === 'function' ? (next as (prev: T) => T)(current) : next
      setStateHook?.(idx, stateValues[idx])
    }
    return [stateValues[idx] as T, setter]
  },
  useEffect() {},
}

function resetHooks() {
  stateValues = []
  stateCursor = 0
  setStateHook = undefined
}

function nextRenderPass() {
  stateCursor = 0
}

const nodeRequire = createRequire(import.meta.url)
const nodeModule = nodeRequire('node:module') as { _load: (request: string, parent: unknown, isMain: boolean) => unknown }
const originalLoad = nodeModule._load

beforeAll(() => {
  nodeModule._load = function (request: string, parent: unknown, isMain: boolean) {
    if (request === 'react') return fakeReact
    return originalLoad.call(this, request, parent, isMain)
  }
})

afterAll(() => {
  nodeModule._load = originalLoad
})

import {
  MOONSET_TIMELINE_PANEL_ID,
  MOONSET_TIMELINE_PANEL_SLOT,
  MoonsetTimelinePanel,
  buildTimelinePanelModel,
  formatReportTimeRange,
  summarizeTimelineReports,
  summarizeTimelineTree,
  type TimelinePanelLabels,
  type TimelineTreeReading,
} from '../src/client/timeline-panel'

const LABELS: TimelinePanelLabels = {
  sectionTitle: '任务与报告',
  openFull: '打开完整时间线',
  tasks: '任务树进度',
  reports: '定时报告',
  showTasks: '展开子任务',
  hideTasks: '收起子任务',
  showReport: '展开报告详情',
  hideReport: '收起报告详情',
  showEarlier: '查看更早报告',
  hideEarlier: '收起更早报告',
  progress: '进展',
  uncertainties: '待确认',
  userActions: '需你处理',
  noActivity: '本时段无新活动',
  statusDone: '已完成',
  statusActive: '进行中',
  statusBlocked: '受阻',
  statusPaused: '已暂停',
  statusPending: '待开始',
}

describe('timeline-panel data derivation', () => {
  it('computes weighted segmented progress, hierarchy depth, and skips retired tasks', () => {
    const tree: TimelineTreeReading = {
      id: 'tree-1',
      title: '适配 DSH 0.3.0-rc.1',
      tasks: [
        { id: 't-root', parent: null, title: '主线任务', status: 'active' },
        { id: 't-1', parent: 't-root', title: '同步 token', status: 'done', timeShare: 2 },
        { id: 't-2', parent: 't-root', title: '编写面板', status: 'active', done: [1, 2], timeShare: 2 },
        { id: 't-3', parent: 't-root', title: '等待真机', status: 'blocked', timeShare: 1 },
        { id: 't-4', parent: 't-root', title: '已废弃任务', status: 'retired', timeShare: 10 },
      ],
    }

    const summary = summarizeTimelineTree(tree)
    expect(summary.id).toBe('tree-1')
    expect(summary.title).toBe('适配 DSH 0.3.0-rc.1')
    expect(summary.progressPercent).toBe(60)
    expect(summary.segments).toEqual({ done: 60, active: 20, blocked: 20, pending: 0 })
    expect(summary.doneCount).toBe(1)
    expect(summary.totalCount).toBe(4)
    expect(summary.activeCount).toBe(2)
    expect(summary.blockedCount).toBe(1)
    expect(summary.tasks.map((t) => [t.id, t.depth])).toEqual([
      ['t-root', 0],
      ['t-1', 1],
      ['t-2', 1],
      ['t-3', 1],
    ])
  })

  it('sorts periodic reports newest-first and keeps ALL earlier reports without truncation', () => {
    const reports = summarizeTimelineReports([1, 2, 3, 4, 5].map((i) => ({
      id: `r${i}`,
      level: 0,
      start: new Date(2026, 11, 14, 9, i * 5).getTime(),
      end: new Date(2026, 11, 14, 9, i * 5 + 5).getTime(),
      summary: {
        progress: [`完成阶段 ${i}`],
        uncertainties: i === 5 ? ['待确认主题色'] : [],
        userActions: i === 5 ? ['请预览'] : [],
      },
    })))

    expect(reports).toBeDefined()
    expect(reports!.count).toBe(5)
    expect(reports!.latest.id).toBe('r5')
    expect(reports!.latest.timeRange).toBe('09:25–09:30')
    expect(reports!.latest.uncertainties).toEqual(['待确认主题色'])
    expect(reports!.earlier.map((r) => r.id)).toEqual(['r4', 'r3', 'r2', 'r1'])
  })

  it('returns null from buildTimelinePanelModel when view is empty or missing', () => {
    expect(buildTimelinePanelModel(undefined)).toBeNull()
    expect(buildTimelinePanelModel(null)).toBeNull()
    expect(buildTimelinePanelModel({ trees: [], reports: [], error: null })).toBeNull()

    const model = buildTimelinePanelModel({
      activeTreeId: 'b',
      trees: [
        { id: 'a', title: 'Tree A', tasks: [] },
        { id: 'b', title: 'Tree B', tasks: [{ id: '1', parent: null, title: 'Step', status: 'done' }] },
      ],
      reports: [],
      error: '同步超时',
    })
    expect(model?.tree?.id).toBe('b')
    expect(model?.error).toBe('同步超时')
  })

  it('formats single-point and interval report timestamps cleanly', () => {
    const t = new Date(2026, 11, 14, 8, 5).getTime()
    expect(formatReportTimeRange(t, t)).toBe('08:05')
  })
})

interface VNode {
  type: unknown
  props: Record<string, unknown>
  children: unknown[]
}

function collectNodes(node: unknown, predicate: (v: VNode) => boolean): VNode[] {
  const hits: VNode[] = []
  const walk = (item: unknown) => {
    if (Array.isArray(item)) {
      for (const sub of item) walk(sub)
      return
    }
    if (typeof item !== 'object' || item === null || !('type' in item)) return
    const vnode = item as VNode
    if (predicate(vnode)) hits.push(vnode)
    walk(vnode.children)
  }
  walk(node)
  return hits
}

describe('MoonsetTimelinePanel component', () => {
  it('returns null when inactive or when Timeline projection is empty', () => {
    resetHooks()
    const inactive = MoonsetTimelinePanel({
      sessionId: 's1',
      isActive: () => false,
      subscribe: () => () => {},
      getLabels: () => LABELS,
      useProjection: () => ({
        trees: [{ id: 't1', title: 'Demo', tasks: [] }],
        reports: [],
      }),
    })
    expect(inactive).toBeNull()

    resetHooks()
    const empty = MoonsetTimelinePanel({
      sessionId: 's1',
      isActive: () => true,
      subscribe: () => () => {},
      getLabels: () => LABELS,
      useProjection: () => undefined,
    })
    expect(empty).toBeNull()
  })

  it('renders clean Antigravity-style cards with violet-to-amber gradient, dismisses overlay on jump, and expands earlier reports', () => {
    resetHooks()
    const openTimeline = vi.fn()
    const dismissOverlay = vi.fn()
    const props = {
      sessionId: 'session-42',
      isActive: () => true,
      subscribe: () => () => {},
      getLabels: () => LABELS,
      openTimeline,
      dismissOverlay,
      useProjection: () => ({
        activeTreeId: 't1',
        trees: [
          {
            id: 't1',
            title: '月落主题适配',
            tasks: [
              { id: '1', parent: null, title: '同步 token', status: 'done' },
              { id: '2', parent: null, title: '会话面板接入', status: 'active', done: [1, 2] },
            ],
          },
        ],
        reports: [
          {
            id: 'r1',
            level: 0,
            start: new Date(2026, 11, 14, 8, 50).getTime(),
            end: new Date(2026, 11, 14, 9, 0).getTime(),
            summary: { progress: ['早先报告内容'], uncertainties: ['历史待确认'], userActions: [] },
          },
          {
            id: 'r2',
            level: 0,
            start: new Date(2026, 11, 14, 9, 0).getTime(),
            end: new Date(2026, 11, 14, 9, 5).getTime(),
            summary: { progress: ['已完成 token 迁移'], uncertainties: [], userActions: [] },
          },
        ],
      }),
    }

    const firstPass = MoonsetTimelinePanel(props)
    expect(firstPass).not.toBeNull()
    const serialized = JSON.stringify(firstPass)
    expect(serialized).not.toMatch(/#[0-9a-fA-F]{3,8}/)
    expect(serialized).toContain('linear-gradient(90deg, var(--dsw-static-deepseek-500) 0%, var(--dsw-static-violet-400) 52%, var(--dsw-static-amber-500) 100%)')
    expect(serialized).not.toContain('早先报告内容')

    const openButtons = collectNodes(
      firstPass,
      (v) => v.type === 'button' && v.props['data-moonset-timeline-open'] !== undefined,
    )
    expect(openButtons).toHaveLength(2)
    ;(openButtons[0].props.onClick as () => void)()
    expect(openTimeline).toHaveBeenCalledWith('session-42')
    expect(dismissOverlay).toHaveBeenCalledTimes(1)

    // Toggle earlier reports list open
    const [earlierToggle] = collectNodes(
      firstPass,
      (v) => v.type === 'button' && v.props['data-moonset-timeline-toggle'] === 'earlier-reports',
    )
    expect(earlierToggle).toBeDefined()
    ;(earlierToggle.props.onClick as () => void)()

    nextRenderPass()
    const secondPass = MoonsetTimelinePanel(props)
    expect(JSON.stringify(secondPass)).toContain('早先报告内容')
    expect(JSON.stringify(secondPass)).not.toContain('历史待确认')

    // Expand individual earlier report r1
    const [reportToggle] = collectNodes(
      secondPass,
      (v) => v.type === 'button' && v.props['data-moonset-timeline-report-toggle'] === 'r1',
    )
    expect(reportToggle).toBeDefined()
    ;(reportToggle.props.onClick as () => void)()

    nextRenderPass()
    const thirdPass = MoonsetTimelinePanel(props)
    expect(JSON.stringify(thirdPass)).toContain('历史待确认')
  })

  it('exports the official session-panel slot constants', () => {
    expect(MOONSET_TIMELINE_PANEL_SLOT).toBe('conversation.session.panel.section')
    expect(MOONSET_TIMELINE_PANEL_ID).toBe('moonset-timeline-panel')
  })

  it('resolves sidebarRight via ctx.inject and ctx.get when wired through apply()', async () => {
    const cleanups: (() => void)[] = []
    const registered: Record<string, unknown>[] = []
    const openTabIn = vi.fn()
    const ctx = {
      theme: {
        register: () => () => {},
        overrideTokens: () => () => {},
        getTheme: () => ({ preference: 'system', active: { colorScheme: 'light' } }),
      },
      locale: {
        register: () => () => {},
        bind: () => (key: string) => key,
      },
      slots: {
        inject: (_name: string, register: () => () => void) => register(),
        register: (entry: Record<string, unknown>) => {
          registered.push(entry)
          return () => {
            const idx = registered.indexOf(entry)
            if (idx !== -1) registered.splice(idx, 1)
          }
        },
      },
      inject: (deps: readonly string[], callback: (scope: Record<string, unknown>) => void | (() => void)) => {
        if (deps.includes('sidebarRight')) {
          return callback({ sidebarRight: { openTabIn, mounted: { getSnapshot: () => 'mounted-1' } } }) ?? (() => {})
        }
        return () => {}
      },
      effect: (fn: () => void | (() => void)) => {
        const dispose = fn()
        if (typeof dispose === 'function') cleanups.push(dispose)
      },
    }

    const { apply } = await import('../src/client/index')
    apply(ctx as never)
    const entry = registered.find((item) => item.id === MOONSET_TIMELINE_PANEL_ID)
    expect(entry).toBeDefined()
    expect(entry?.name).toBe(MOONSET_TIMELINE_PANEL_SLOT)
    const injected = (entry?.inject as (sid?: string) => { openTimeline?: (id?: string) => void })('s-99')
    injected.openTimeline?.()
    expect(openTabIn).toHaveBeenCalledWith('s-99', 'timeline')

    // Fallback to mounted session id when sessionId is omitted
    const injectedNoSid = (entry?.inject as (sid?: string) => { openTimeline?: (id?: string) => void })(undefined)
    injectedNoSid.openTimeline?.()
    expect(openTabIn).toHaveBeenCalledWith('mounted-1', 'timeline')

    for (const dispose of cleanups) dispose()
    expect(registered.find((item) => item.id === MOONSET_TIMELINE_PANEL_ID)).toBeUndefined()
  })
})
