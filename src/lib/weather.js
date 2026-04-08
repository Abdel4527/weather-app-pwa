// WMO weather code → human label + icon name
const WMO_MAP = {
  0:  { condition: 'Clear sky',                  icon: '01d' },
  1:  { condition: 'Mainly clear',               icon: '02d' },
  2:  { condition: 'Partly cloudy',              icon: '03d' },
  3:  { condition: 'Overcast',                   icon: '04d' },
  45: { condition: 'Fog',                        icon: '50d' },
  48: { condition: 'Icy fog',                    icon: '50d' },
  51: { condition: 'Light drizzle',              icon: '09d' },
  53: { condition: 'Moderate drizzle',           icon: '09d' },
  55: { condition: 'Dense drizzle',              icon: '09d' },
  56: { condition: 'Freezing drizzle',           icon: '09d' },
  57: { condition: 'Heavy freezing drizzle',     icon: '09d' },
  61: { condition: 'Slight rain',                icon: '10d' },
  63: { condition: 'Moderate rain',              icon: '10d' },
  65: { condition: 'Heavy rain',                 icon: '10d' },
  66: { condition: 'Freezing rain',              icon: '10d' },
  67: { condition: 'Heavy freezing rain',        icon: '10d' },
  71: { condition: 'Slight snow',                icon: '13d' },
  73: { condition: 'Moderate snow',              icon: '13d' },
  75: { condition: 'Heavy snow',                 icon: '13d' },
  77: { condition: 'Snow grains',                icon: '13d' },
  80: { condition: 'Rain showers',               icon: '09d' },
  81: { condition: 'Moderate rain showers',      icon: '09d' },
  82: { condition: 'Violent rain showers',       icon: '09d' },
  85: { condition: 'Snow showers',               icon: '13d' },
  86: { condition: 'Heavy snow showers',         icon: '13d' },
  95: { condition: 'Thunderstorm',               icon: '11d' },
  96: { condition: 'Thunderstorm with hail',     icon: '11d' },
  99: { condition: 'Thunderstorm with heavy hail', icon: '11d' },
}

function resolveCondition(code) {
  return WMO_MAP[code] ?? { condition: 'Unknown', icon: '01d' }
}

export async function fetchWeatherByCoords(lat, lon) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,weathercode&temperature_unit=celsius`

  const res = await fetch(url)
  if (!res.ok) throw new Error(`Weather fetch failed: ${res.status}`)

  const data = await res.json()
  const { temperature_2m, weathercode } = data.current
  const { condition, icon } = resolveCondition(weathercode)

  return {
    temp: temperature_2m,
    condition,
    icon,
    fetchedAt: new Date().toISOString(),
    lat,
    lon,
  }
}

export async function geocodeCity(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Geocoding failed: ${res.status}`)

  const data = await res.json()
  if (!data.results || data.results.length === 0) throw new Error('City not found')

  const { latitude, longitude } = data.results[0]
  return { lat: latitude, lon: longitude }
}

// Returns true if fetchedAt is older than 60 minutes or missing
export function isStale(fetchedAt) {
  if (!fetchedAt) return true
  const age = Date.now() - new Date(fetchedAt).getTime()
  if (isNaN(age)) return true
  return age > 60 * 60 * 1000
}
