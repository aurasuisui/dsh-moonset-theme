// @vitest-environment node
/**
 * 0.1.12 inline composer stats (`conversation.input.right`): formatting rules,
 * honest cache-hit percentage rounding, context occupancy derivation, and
 * full model synthesis.
 */
import { describe, expect, it } from 'vitest'
import {
  contextRingColorVar,
  deriveInlineStatsModel,
  formatCacheHitPercent,
  formatDuration,
  formatExactTokens,
  formatTokens,
  formatTokensPerSecond,
  resolveContextOccupancy,
  type ComposerStatsLabels,
} from '../src/client/composer-stats'

const LABELS: ComposerStatsLabels = {
  turnsUnit: '轮',
  stepsUnit: '步',
  cacheHit: '缓存命中',
  cachedShort: '缓存',
  activityTitle: '会话统计',
  llmTime: '模型耗时',
  toolTime: '工具耗时',
  ttft: '首字延迟',
  speed: '生成速度',
  usageTitle: 'Token 用量',
  input: '输入',
  cacheRead: '缓存读取',
  cacheWrite: '缓存写入',
  output: '输出',
  contextTitle: '上下文',
  system: '系统提示',
  tools: '工具',
  messages: '对话',
}

describe('composer-stats formatters', () => {
  it('formats compact token counts across integer, K, and M tiers', () => {
    expect(formatTokens(0)).toBe('0')
    expect(formatTokens(517)).toBe('517')
    expect(formatTokens(12_240)).toBe('12.2K')
    expect(formatTokens(517_000)).toBe('517K')
    expect(formatTokens(1_240_000)).toBe('1.2M')
    expect(formatTokens(241_400_000)).toBe('241M')
  })

  it('formats exact token counts and durations', () => {
    expect(formatExactTokens(0)).toBe('0')
    expect(formatExactTokens(241_123_456)).toBe('241,123,456')
    expect(formatDuration(45_240)).toBe('45.2s')
    expect(formatDuration(162_000)).toBe('2m42s')
    expect(formatTokensPerSecond(8.36)).toBe('8.4')
    expect(formatTokensPerSecond(238.4)).toBe('238')
  })

  it('never rounds a partial cache hit up to 100%', () => {
    expect(formatCacheHitPercent(0, 0)).toBeNull()
    expect(formatCacheHitPercent(1000, 1000)).toBe('100')
    expect(formatCacheHitPercent(950, 1000)).toBe('95')
    expect(formatCacheHitPercent(999, 1000)).toBe('99.9')
    expect(formatCacheHitPercent(9999, 10000)).toBe('99.99')
  })

  it('derives bounded context occupancy from projectedTokens or pressureTokens', () => {
    expect(resolveContextOccupancy(undefined)).toBeNull()
    expect(resolveContextOccupancy({ pressureTokens: 1000 })).toBeNull()
    expect(resolveContextOccupancy({ pressureTokens: 20_000, projectedTokens: 56_000, contextWindow: 100_000 })).toEqual({
      percent: 56,
      usedTokens: 56_000,
      contextWindow: 100_000,
    })
    expect(resolveContextOccupancy({ pressureTokens: 150_000, contextWindow: 100_000 })?.percent).toBe(100)
  })
})

describe('deriveInlineStatsModel', () => {
  it('returns null when inactive or when all three readings are empty', () => {
    expect(
      deriveInlineStatsModel({
        active: false,
        stats: { turns: 1, steps: 2, llmMs: 1000, toolMs: 0, ttftMs: 0, ttftSteps: 0, decodeMs: 500, decodeTokens: 50 },
        usage: { uncachedInputTokens: 100, outputTokens: 50, cacheReadTokens: 900, cacheWriteTokens: 0 },
        pressure: { projectedTokens: 1000, contextWindow: 10_000 },
        breakdown: undefined,
        labels: LABELS,
      }),
    ).toBeNull()

    expect(
      deriveInlineStatsModel({
        active: true,
        stats: { turns: 0, steps: 0, llmMs: 0, toolMs: 0, ttftMs: 0, ttftSteps: 0, decodeMs: 0, decodeTokens: 0 },
        usage: { uncachedInputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
        pressure: undefined,
        breakdown: undefined,
        labels: LABELS,
      }),
    ).toBeNull()
  })

  it('builds complete single-row summaries and popover detail rows', () => {
    const model = deriveInlineStatsModel({
      active: true,
      stats: {
        turns: 73,
        steps: 556,
        llmMs: 120_000,
        toolMs: 45_200,
        ttftMs: 3_000,
        ttftSteps: 2,
        decodeMs: 10_000,
        decodeTokens: 2_380,
      },
      usage: {
        uncachedInputTokens: 10_000_000,
        cacheReadTokens: 229_000_000,
        cacheWriteTokens: 1_000_000,
        outputTokens: 1_000_000,
      },
      pressure: { projectedTokens: 56_000, contextWindow: 100_000 },
      breakdown: { systemTokens: 8_000, toolsTokens: 4_000, messageTokens: 44_000 },
      labels: LABELS,
    })

    expect(model?.activity?.summary).toBe('73 轮 556 步 · 238 tok/s')
    expect(model?.activity?.detail?.rows.map((r) => `${r.label}:${r.value}`)).toEqual([
      '模型耗时:2m0s',
      '工具耗时:45.2s',
      '首字延迟:1.5s',
      '生成速度:238 tok/s',
    ])

    expect(model?.usage?.summary).toBe('241M · 缓存 95%')
    expect(model?.usage?.detail.rows).toHaveLength(5)

    expect(model?.context?.summary).toBe('56%')
    expect(model?.context?.colorVar).toBe('--dsw-static-deepseek-500')
    expect(model?.context?.detail.segments).toHaveLength(3)
    expect(model?.context?.detail.rows.map((r) => `${r.label}:${r.value}`)).toEqual([
      '系统提示:~8K',
      '工具:~4K',
      '对话:~44K',
    ])
  })

  it('uses ASCII/English compact spacing and semantic context ring colors', () => {
    expect(contextRingColorVar(50)).toBe('--dsw-static-deepseek-500')
    expect(contextRingColorVar(75)).toBe('--dsw-static-amber-500')
    expect(contextRingColorVar(90)).toBe('--dsw-alias-state-error-primary')

    const enModel = deriveInlineStatsModel({
      active: true,
      stats: { turns: 73, steps: 556, llmMs: 1000, toolMs: 0, ttftMs: 0, ttftSteps: 0, decodeMs: 10_000, decodeTokens: 2_380 },
      usage: { uncachedInputTokens: 10_000_000, cacheReadTokens: 229_000_000, cacheWriteTokens: 1_000_000, outputTokens: 1_000_000 },
      pressure: { projectedTokens: 82_000, contextWindow: 100_000 },
      breakdown: undefined,
      labels: { ...LABELS, turnsUnit: 't', stepsUnit: 's', cachedShort: 'cache' },
    })

    expect(enModel?.activity?.summary).toBe('73t 556s · 238 tok/s')
    expect(enModel?.usage?.summary).toBe('241M · 95% cache')
    expect(enModel?.context?.colorVar).toBe('--dsw-static-amber-500')
  })
})
