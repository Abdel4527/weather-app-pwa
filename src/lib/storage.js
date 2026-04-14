const SETTINGS_DEFAULTS = {
  notificationsEnabled: false,
  locationMode: 'gps',
  manualCity: '',
  unit: 'celsius',
}

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    return JSON.parse(raw)
  } catch {
    localStorage.removeItem(key)
    return fallback
  }
}

function safeWrite(key, value, onWriteError) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (err) {
    if (onWriteError) onWriteError(err)
  }
}

function isValidTask(t) {
  return (
    t && typeof t.id === 'string' &&
    typeof t.text === 'string' &&
    typeof t.completed === 'boolean' &&
    (t.dueDate === null || typeof t.dueDate === 'string') &&
    typeof t.createdAt === 'string'
  )
}

function isValidRule(r) {
  if (!r || typeof r.id !== 'string' || typeof r.message !== 'string') return false
  if (r.lastTriggeredAt !== null && typeof r.lastTriggeredAt !== 'string') return false
  if (r.direction === 'above' || r.direction === 'below') {
    return typeof r.temp === 'number'
  }
  if (r.direction === 'between') {
    return typeof r.tempMin === 'number' &&
           typeof r.tempMax === 'number' &&
           r.tempMin < r.tempMax
  }
  return false
}

function isValidCache(c) {
  return (
    c &&
    typeof c.temp === 'number' &&
    typeof c.condition === 'string' &&
    typeof c.icon === 'string' &&
    typeof c.fetchedAt === 'string' &&
    typeof c.lat === 'number' &&
    typeof c.lon === 'number'
  )
}

export function readTasks() {
  const data = safeRead('tasks', [])
  if (!Array.isArray(data)) {
    localStorage.removeItem('tasks')
    return []
  }
  return data.filter(isValidTask)
}

export function writeTasks(tasks, onWriteError) {
  safeWrite('tasks', tasks, onWriteError)
}

export function readWeatherRules() {
  const data = safeRead('weatherRules', [])
  if (!Array.isArray(data)) {
    localStorage.removeItem('weatherRules')
    return []
  }
  return data.filter(isValidRule)
}

export function writeWeatherRules(rules, onWriteError) {
  safeWrite('weatherRules', rules, onWriteError)
}

export function readSettings() {
  const data = safeRead('settings', {})
  if (typeof data !== 'object' || Array.isArray(data)) {
    localStorage.removeItem('settings')
    return { ...SETTINGS_DEFAULTS }
  }
  return { ...SETTINGS_DEFAULTS, ...data }
}

export function writeSettings(settings, onWriteError) {
  safeWrite('settings', settings, onWriteError)
}

export function readWeatherCache() {
  const data = safeRead('weatherCache', null)
  if (!isValidCache(data)) return null
  return data
}

export function writeWeatherCache(cache, onWriteError) {
  safeWrite('weatherCache', cache, onWriteError)
}
