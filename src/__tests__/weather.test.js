import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fetchWeatherByCoords, geocodeCity, isStale } from '../lib/weather'

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('fetchWeatherByCoords', () => {
  it('returns parsed weather object on success', async () => {
    const mockResponse = {
      current: {
        temperature_2m: 22.5,
        weathercode: 0,
        time: '2026-04-07T08:00',
      }
    }
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    })

    const result = await fetchWeatherByCoords(40.7, -74.0)
    expect(result.temp).toBe(22.5)
    expect(result.lat).toBe(40.7)
    expect(result.lon).toBe(-74.0)
    expect(typeof result.condition).toBe('string')
    expect(typeof result.icon).toBe('string')
    expect(typeof result.fetchedAt).toBe('string')
  })

  it('throws when fetch response is not ok', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 429 })
    await expect(fetchWeatherByCoords(40.7, -74.0)).rejects.toThrow('Weather fetch failed')
  })

  it('throws when fetch itself rejects (network error)', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('Network error'))
    await expect(fetchWeatherByCoords(40.7, -74.0)).rejects.toThrow('Network error')
  })

  it('returns condition "Unknown" for unrecognized weather code', async () => {
    const mockResponse = {
      current: { temperature_2m: 15, weathercode: 999, time: '2026-04-07T08:00' }
    }
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    })
    const result = await fetchWeatherByCoords(0, 0)
    expect(result.condition).toBe('Unknown')
  })
})

describe('geocodeCity', () => {
  it('returns lat/lon for a valid city name', async () => {
    const mockResponse = {
      results: [{ latitude: 51.5074, longitude: -0.1278, name: 'London' }]
    }
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    })

    const result = await geocodeCity('London')
    expect(result.lat).toBe(51.5074)
    expect(result.lon).toBe(-0.1278)
  })

  it('throws when city is not found', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ results: [] }),
    })
    await expect(geocodeCity('Zzzyxqq')).rejects.toThrow('City not found')
  })

  it('URL-encodes city names with spaces', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ results: [{ latitude: 40.7, longitude: -74.0, name: 'New York' }] }),
    })
    await geocodeCity('New York')
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('New%20York')
    )
  })
})

describe('isStale', () => {
  it('returns false for cache fetched 30 minutes ago', () => {
    const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString()
    expect(isStale(thirtyMinsAgo)).toBe(false)
  })

  it('returns true for cache fetched 70 minutes ago', () => {
    const seventyMinsAgo = new Date(Date.now() - 70 * 60 * 1000).toISOString()
    expect(isStale(seventyMinsAgo)).toBe(true)
  })

  it('returns true for null fetchedAt', () => {
    expect(isStale(null)).toBe(true)
  })

  it('returns true for an invalid date string', () => {
    expect(isStale('not-a-date')).toBe(true)
  })
})
