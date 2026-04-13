import { describe, it, expect } from 'vitest'
import { evaluateRules } from '../lib/rules'

const now = new Date('2026-04-07T10:00:00Z').getTime()

function rule(overrides = {}) {
  return {
    id: '1',
    direction: 'above',
    temp: 25,
    message: 'Wear sunscreen',
    lastTriggeredAt: null,
    ...overrides,
  }
}

describe('evaluateRules', () => {
  it('returns matching rule when temp is above threshold', () => {
    const result = evaluateRules(30, [rule()], now)
    expect(result).toHaveLength(1)
    expect(result[0].message).toBe('Wear sunscreen')
  })

  it('returns no matches when temp is below above-threshold', () => {
    expect(evaluateRules(20, [rule()], now)).toHaveLength(0)
  })

  it('returns matching rule when temp is below threshold (direction: below)', () => {
    const r = rule({ direction: 'below', temp: 5, message: 'Wear a coat' })
    expect(evaluateRules(2, [r], now)).toHaveLength(1)
  })

  it('does not fire when temp equals threshold exactly (strict comparison)', () => {
    expect(evaluateRules(25, [rule()], now)).toHaveLength(0)
  })

  it('respects cooldown: does not fire if lastTriggeredAt is within 1 hour', () => {
    const recentlyTriggered = new Date(now - 30 * 60 * 1000).toISOString()
    expect(evaluateRules(30, [rule({ lastTriggeredAt: recentlyTriggered })], now)).toHaveLength(0)
  })

  it('fires again after cooldown expires (>= 1 hour since last triggered)', () => {
    const expiredTrigger = new Date(now - 61 * 60 * 1000).toISOString()
    expect(evaluateRules(30, [rule({ lastTriggeredAt: expiredTrigger })], now)).toHaveLength(1)
  })

  it('fires exactly at cooldown boundary (exactly 1 hour since last triggered)', () => {
    const exactBoundary = new Date(now - 60 * 60 * 1000).toISOString()
    expect(evaluateRules(30, [rule({ lastTriggeredAt: exactBoundary })], now)).toHaveLength(1)
  })

  it('evaluates multiple rules independently', () => {
    const rules = [
      rule({ id: '1', direction: 'above', temp: 20, message: 'Warm' }),
      rule({ id: '2', direction: 'below', temp: 0, message: 'Freezing' }),
    ]
    expect(evaluateRules(25, rules, now)).toHaveLength(1)
    expect(evaluateRules(-5, rules, now)).toHaveLength(1)
    expect(evaluateRules(15, rules, now)).toHaveLength(0)
  })
})
