import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  readTasks, writeTasks,
  readWeatherRules, writeWeatherRules,
  readSettings, writeSettings,
  readWeatherCache, writeWeatherCache,
} from '../lib/storage'

const VALID_TASK = { id: '1', text: 'Buy milk', completed: false, dueDate: null, createdAt: '2026-01-01T00:00:00Z' }
const VALID_RULE = { id: '1', direction: 'above', temp: 30, message: 'Hot!', lastTriggeredAt: null }
const VALID_BETWEEN_RULE = { id: '2', direction: 'between', tempMin: 10, tempMax: 20, message: 'Cool!', lastTriggeredAt: null }
const VALID_SETTINGS = { notificationsEnabled: true, locationMode: 'gps', manualCity: '', unit: 'fahrenheit' }
const VALID_CACHE = { temp: 22, condition: 'Clear sky', icon: '01d', fetchedAt: '2026-01-01T00:00:00Z', lat: 40.7, lon: -74.0 }

beforeEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('readTasks', () => {
  it('returns [] when localStorage is empty', () => {
    expect(readTasks()).toEqual([])
  })

  it('returns parsed array when data is valid', () => {
    localStorage.setItem('tasks', JSON.stringify([VALID_TASK]))
    expect(readTasks()).toEqual([VALID_TASK])
  })

  it('returns [] and clears key when JSON is corrupt', () => {
    localStorage.setItem('tasks', 'not-json{{{')
    expect(readTasks()).toEqual([])
    expect(localStorage.getItem('tasks')).toBeNull()
  })

  it('returns [] and clears key when data is wrong shape (not array)', () => {
    localStorage.setItem('tasks', JSON.stringify({ oops: true }))
    expect(readTasks()).toEqual([])
    expect(localStorage.getItem('tasks')).toBeNull()
  })

  it('filters out tasks with missing required fields', () => {
    const bad = { id: '2', completed: false } // missing text, createdAt
    localStorage.setItem('tasks', JSON.stringify([VALID_TASK, bad]))
    expect(readTasks()).toEqual([VALID_TASK])
  })
})

describe('writeTasks', () => {
  it('serializes and stores tasks', () => {
    writeTasks([VALID_TASK])
    expect(JSON.parse(localStorage.getItem('tasks'))).toEqual([VALID_TASK])
  })

  it('calls onWriteError when localStorage.setItem throws', () => {
    const onError = vi.fn()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceeded') })
    writeTasks([VALID_TASK], onError)
    expect(onError).toHaveBeenCalledWith(expect.any(Error))
  })
})

describe('readWeatherRules', () => {
  it('returns [] when empty', () => {
    expect(readWeatherRules()).toEqual([])
  })

  it('returns valid rules', () => {
    localStorage.setItem('weatherRules', JSON.stringify([VALID_RULE]))
    expect(readWeatherRules()).toEqual([VALID_RULE])
  })

  it('returns [] on corrupt JSON', () => {
    localStorage.setItem('weatherRules', '{{bad')
    expect(readWeatherRules()).toEqual([])
  })

  it('filters rules with invalid direction', () => {
    const bad = { ...VALID_RULE, direction: 'sideways' }
    localStorage.setItem('weatherRules', JSON.stringify([VALID_RULE, bad]))
    expect(readWeatherRules()).toEqual([VALID_RULE])
  })

  it('returns [] and clears key when data is wrong shape (not array)', () => {
    localStorage.setItem('weatherRules', JSON.stringify({ oops: true }))
    expect(readWeatherRules()).toEqual([])
    expect(localStorage.getItem('weatherRules')).toBeNull()
  })

  it('accepts a valid between rule', () => {
    localStorage.setItem('weatherRules', JSON.stringify([VALID_BETWEEN_RULE]))
    expect(readWeatherRules()).toEqual([VALID_BETWEEN_RULE])
  })

  it('drops a between rule where tempMin is greater than tempMax', () => {
    const invalid = { ...VALID_BETWEEN_RULE, tempMin: 20, tempMax: 10 }
    localStorage.setItem('weatherRules', JSON.stringify([invalid]))
    expect(readWeatherRules()).toEqual([])
  })

  it('drops a between rule where tempMin equals tempMax', () => {
    const invalid = { ...VALID_BETWEEN_RULE, tempMin: 15, tempMax: 15 }
    localStorage.setItem('weatherRules', JSON.stringify([invalid]))
    expect(readWeatherRules()).toEqual([])
  })

  it('keeps valid above/below rules alongside valid between rules', () => {
    localStorage.setItem('weatherRules', JSON.stringify([VALID_RULE, VALID_BETWEEN_RULE]))
    expect(readWeatherRules()).toEqual([VALID_RULE, VALID_BETWEEN_RULE])
  })
})

describe('readSettings', () => {
  it('returns defaults when empty', () => {
    expect(readSettings()).toEqual({ notificationsEnabled: false, locationMode: 'gps', manualCity: '', unit: 'celsius' })
  })

  it('returns stored settings when valid', () => {
    localStorage.setItem('settings', JSON.stringify(VALID_SETTINGS))
    expect(readSettings()).toEqual(VALID_SETTINGS)
  })

  it('returns defaults on corrupt JSON', () => {
    localStorage.setItem('settings', '{{bad')
    expect(readSettings()).toEqual({ notificationsEnabled: false, locationMode: 'gps', manualCity: '', unit: 'celsius' })
  })

  it('merges partial settings with defaults', () => {
    localStorage.setItem('settings', JSON.stringify({ notificationsEnabled: true }))
    expect(readSettings()).toEqual({ notificationsEnabled: true, locationMode: 'gps', manualCity: '', unit: 'celsius' })
  })
})

describe('readWeatherCache', () => {
  it('returns null when empty', () => {
    expect(readWeatherCache()).toBeNull()
  })

  it('returns cache when valid', () => {
    localStorage.setItem('weatherCache', JSON.stringify(VALID_CACHE))
    expect(readWeatherCache()).toEqual(VALID_CACHE)
  })

  it('returns null on corrupt JSON', () => {
    localStorage.setItem('weatherCache', 'bad{{')
    expect(readWeatherCache()).toBeNull()
  })

  it('returns null when required fields are missing', () => {
    localStorage.setItem('weatherCache', JSON.stringify({ temp: 22 }))
    expect(readWeatherCache()).toBeNull()
  })
})

describe('writeWeatherRules', () => {
  it('serializes and stores rules', () => {
    writeWeatherRules([VALID_RULE])
    expect(JSON.parse(localStorage.getItem('weatherRules'))).toEqual([VALID_RULE])
  })

  it('calls onWriteError when localStorage.setItem throws', () => {
    const onError = vi.fn()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceeded') })
    writeWeatherRules([VALID_RULE], onError)
    expect(onError).toHaveBeenCalledWith(expect.any(Error))
  })
})

describe('writeSettings', () => {
  it('serializes and stores settings', () => {
    writeSettings(VALID_SETTINGS)
    expect(JSON.parse(localStorage.getItem('settings'))).toEqual(VALID_SETTINGS)
  })

  it('calls onWriteError when localStorage.setItem throws', () => {
    const onError = vi.fn()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceeded') })
    writeSettings(VALID_SETTINGS, onError)
    expect(onError).toHaveBeenCalledWith(expect.any(Error))
  })
})

describe('writeWeatherCache', () => {
  it('serializes and stores weatherCache', () => {
    writeWeatherCache(VALID_CACHE)
    expect(JSON.parse(localStorage.getItem('weatherCache'))).toEqual(VALID_CACHE)
  })

  it('calls onWriteError when localStorage.setItem throws', () => {
    const onError = vi.fn()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceeded') })
    writeWeatherCache(VALID_CACHE, onError)
    expect(onError).toHaveBeenCalledWith(expect.any(Error))
  })
})
