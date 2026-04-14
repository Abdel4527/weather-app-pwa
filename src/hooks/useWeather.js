import { useState, useEffect, useCallback } from 'react'
import { readWeatherCache, writeWeatherCache, readSettings } from '../lib/storage'
import { fetchWeatherByCoords, geocodeCity, isStale } from '../lib/weather'
import { useToast } from '../context/ToastContext'

export function useWeather() {
  const [cache, setCache] = useState(() => readWeatherCache())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const { addToast } = useToast()

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const settings = readSettings()
      let lat, lon

      if (settings.locationMode === 'manual' && settings.manualCity.trim()) {
        const coords = await geocodeCity(settings.manualCity.trim())
        lat = coords.lat
        lon = coords.lon
      } else {
        const pos = await new Promise((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000 })
        )
        lat = pos.coords.latitude
        lon = pos.coords.longitude
      }

      const weather = await fetchWeatherByCoords(lat, lon)
      writeWeatherCache(weather, () => addToast('Failed to save weather data'))
      setCache(weather)
    } catch (err) {
      setError(err.message)
      addToast(`Weather update failed: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }, [addToast])

  // Fetch on mount if cache is stale
  useEffect(() => {
    if (!cache || isStale(cache.fetchedAt)) {
      refresh()
    }
  }, [])

  // Refresh every 60 minutes while app is active
  useEffect(() => {
    const interval = setInterval(refresh, 60 * 60 * 1000)
    return () => clearInterval(interval)
  }, [refresh])

  return { cache, loading, error, refresh }
}
