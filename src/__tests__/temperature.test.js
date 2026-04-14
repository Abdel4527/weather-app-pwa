import { describe, it, expect } from 'vitest'
import { celsiusToFahrenheit, fahrenheitToCelsius, formatTemp, formatRuleCondition } from '../lib/temperature'

describe('celsiusToFahrenheit', () => {
  it('converts 0°C to 32°F', () => {
    expect(celsiusToFahrenheit(0)).toBe(32)
  })

  it('converts 100°C to 212°F', () => {
    expect(celsiusToFahrenheit(100)).toBe(212)
  })

  it('converts -40°C to -40°F (crossover point)', () => {
    expect(celsiusToFahrenheit(-40)).toBe(-40)
  })

  it('converts 20°C to 68°F', () => {
    expect(celsiusToFahrenheit(20)).toBe(68)
  })
})

describe('fahrenheitToCelsius', () => {
  it('converts 32°F to 0°C', () => {
    expect(fahrenheitToCelsius(32)).toBe(0)
  })

  it('converts 212°F to 100°C', () => {
    expect(fahrenheitToCelsius(212)).toBe(100)
  })

  it('converts 68°F to 20°C', () => {
    expect(fahrenheitToCelsius(68)).toBe(20)
  })

  it('round-trips with celsiusToFahrenheit within floating point tolerance', () => {
    const original = 22.5
    const roundTripped = fahrenheitToCelsius(celsiusToFahrenheit(original))
    expect(Math.abs(roundTripped - original)).toBeLessThan(0.0001)
  })
})

describe('formatTemp', () => {
  it('formats an integer Celsius value', () => {
    expect(formatTemp(18, 'celsius')).toBe('18°C')
  })

  it('formats a fractional Celsius value by rounding', () => {
    expect(formatTemp(18.6, 'celsius')).toBe('19°C')
    expect(formatTemp(18.4, 'celsius')).toBe('18°C')
  })

  it('converts to Fahrenheit and formats', () => {
    expect(formatTemp(0, 'fahrenheit')).toBe('32°F')
    expect(formatTemp(100, 'fahrenheit')).toBe('212°F')
  })

  it('rounds Fahrenheit output to nearest integer', () => {
    // 20°C = 68°F exactly
    expect(formatTemp(20, 'fahrenheit')).toBe('68°F')
    // 21°C = 69.8°F → rounds to 70
    expect(formatTemp(21, 'fahrenheit')).toBe('70°F')
  })
})

describe('formatRuleCondition', () => {
  it('formats an above rule in Celsius', () => {
    const r = { direction: 'above', temp: 20 }
    expect(formatRuleCondition(r, 'celsius')).toBe('Temp above 20°C')
  })

  it('formats a below rule in Celsius', () => {
    const r = { direction: 'below', temp: 5 }
    expect(formatRuleCondition(r, 'celsius')).toBe('Temp below 5°C')
  })

  it('formats a between rule in Celsius', () => {
    const r = { direction: 'between', tempMin: 10, tempMax: 20 }
    expect(formatRuleCondition(r, 'celsius')).toBe('Temp between 10°C and 20°C')
  })

  it('formats an above rule converted to Fahrenheit', () => {
    // 20°C = 68°F
    const r = { direction: 'above', temp: 20 }
    expect(formatRuleCondition(r, 'fahrenheit')).toBe('Temp above 68°F')
  })

  it('formats a between rule converted to Fahrenheit', () => {
    // 10°C = 50°F, 20°C = 68°F
    const r = { direction: 'between', tempMin: 10, tempMax: 20 }
    expect(formatRuleCondition(r, 'fahrenheit')).toBe('Temp between 50°F and 68°F')
  })

  it('formats a between rule with float Celsius thresholds, rounding for display', () => {
    // fahrenheitToCelsius(30) = -1.111...°C, fahrenheitToCelsius(40) = 4.444...°C
    const r = { direction: 'between', tempMin: -1.111, tempMax: 4.444 }
    expect(formatRuleCondition(r, 'celsius')).toBe('Temp between -1°C and 4°C')
  })
})
