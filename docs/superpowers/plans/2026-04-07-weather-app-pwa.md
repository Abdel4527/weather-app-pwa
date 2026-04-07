# Weather App PWA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a mobile-first PWA with weather-based smart alerts, a to-do/reminder system, and localStorage persistence — no backend required.

**Architecture:** React + Vite SPA with React Router (3 pages: Dashboard, Tasks, Settings). All state lives in localStorage, accessed through a validated storage layer. Weather data is fetched from Open-Meteo on load and every 60 minutes while the app is active. Notifications are in-app only (Web Notifications API), scheduled via setTimeout while the app is open.

**Tech Stack:** React 18, Vite, React Router v6, Vitest, @testing-library/react, Open-Meteo API (no key), Web Geolocation API, Web Notifications API, localStorage, Vercel (deploy target)

---

## File Map

| File | Responsibility |
|------|---------------|
| `src/lib/storage.js` | localStorage read/write with schema validation and write-failure toast signaling |
| `src/lib/weather.js` | Open-Meteo fetch + city geocoding via Open-Meteo geocoding API |
| `src/lib/rules.js` | Evaluate weatherRules against current temp; enforce per-rule cooldown |
| `src/lib/notifications.js` | Request Notification permission, fire Web Notification |
| `src/context/ToastContext.jsx` | Global toast state (add/dismiss) via React context |
| `src/components/Toast.jsx` | Toast UI rendered at app root, auto-dismiss after 4s |
| `src/components/BottomNav.jsx` | Three-tab bottom navigation bar |
| `src/hooks/useSettings.js` | Read/write settings from localStorage |
| `src/hooks/useWeatherRules.js` | Weather rules CRUD + lastTriggeredAt updates |
| `src/hooks/useTasks.js` | Tasks CRUD, setTimeout reminders, missed-reminder rescan on mount |
| `src/hooks/useWeather.js` | Fetch weather on mount + 60-min interval; write to weatherCache |
| `src/pages/Dashboard.jsx` | Weather display + today's tasks quick-view |
| `src/pages/Tasks.jsx` | Full task list with filters (All/Today/Completed), add/edit/delete |
| `src/pages/Settings.jsx` | Weather rules editor, notification permission UI, location settings |
| `src/App.jsx` | Router setup, ToastProvider, global layout |
| `src/main.jsx` | Vite entry point + service worker registration |
| `public/manifest.json` | PWA manifest (name, icons, display: standalone) |
| `public/sw.js` | Minimal service worker (cache-first for offline shell) |
| `src/__tests__/setup.js` | Vitest global setup (jest-dom matchers) |
| `src/__tests__/storage.test.js` | Unit tests: validation, write failures, corrupt data recovery |
| `src/__tests__/rules.test.js` | Unit tests: rule matching, cooldown, no-duplicate enforcement |
| `src/__tests__/weather.test.js` | Unit tests: API response parsing, geocoding, stale detection |
| `src/__tests__/notifications.test.js` | Unit tests: permission guard, notification dispatch |

---

## Task 1: Project Bootstrap

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `src/main.jsx`, `src/App.jsx`, `src/index.css`

- [ ] **Step 1: Scaffold project with Vite**

Run from `C:/Users/manae/Desktop/weather app and lists/`:
```bash
npm create vite@latest . -- --template react
```
Accept the "target directory is not empty" prompt (existing `docs/` folder is fine).

- [ ] **Step 2: Install dependencies**

```bash
npm install react-router-dom
npm install -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
```

- [ ] **Step 3: Configure Vitest in vite.config.js**

Replace the generated `vite.config.js` with:
```js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/__tests__/setup.js',
  },
})
```

- [ ] **Step 4: Create test setup file**

Create `src/__tests__/setup.js`:
```js
import '@testing-library/jest-dom'
```

- [ ] **Step 5: Add test script to package.json**

In `package.json`, ensure scripts includes:
```json
"scripts": {
  "dev": "vite",
  "build": "vite build",
  "test": "vitest run",
  "test:watch": "vitest"
}
```

- [ ] **Step 6: Verify setup**

```bash
npm test
```
Expected: `No test files found` (not a failure — just empty suite).

- [ ] **Step 7: Commit**

```bash
git init
git add .
git commit -m "feat: bootstrap React + Vite project with Vitest"
```

---

## Task 2: Storage Layer

**Files:**
- Create: `src/lib/storage.js`
- Create: `src/__tests__/storage.test.js`

### Schemas (used throughout)

```js
// tasks item
{ id: string, text: string, completed: boolean, dueDate: string|null, createdAt: string }

// weatherRule item
{ id: string, direction: 'above'|'below', temp: number, message: string, lastTriggeredAt: string|null }

// settings object
{ notificationsEnabled: boolean, locationMode: 'gps'|'manual', manualCity: string }

// weatherCache object
{ temp: number, condition: string, icon: string, fetchedAt: string, lat: number, lon: number }
```

- [ ] **Step 1: Write failing tests**

Create `src/__tests__/storage.test.js`:
```js
import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  readTasks, writeTasks,
  readWeatherRules, writeWeatherRules,
  readSettings, writeSettings,
  readWeatherCache, writeWeatherCache,
} from '../lib/storage'

const VALID_TASK = { id: '1', text: 'Buy milk', completed: false, dueDate: null, createdAt: '2026-01-01T00:00:00Z' }
const VALID_RULE = { id: '1', direction: 'above', temp: 30, message: 'Hot!', lastTriggeredAt: null }
const VALID_SETTINGS = { notificationsEnabled: true, locationMode: 'gps', manualCity: '' }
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
    expect(onError).toHaveBeenCalledOnce()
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
})

describe('readSettings', () => {
  it('returns defaults when empty', () => {
    expect(readSettings()).toEqual({ notificationsEnabled: false, locationMode: 'gps', manualCity: '' })
  })

  it('returns stored settings when valid', () => {
    localStorage.setItem('settings', JSON.stringify(VALID_SETTINGS))
    expect(readSettings()).toEqual(VALID_SETTINGS)
  })

  it('returns defaults on corrupt JSON', () => {
    localStorage.setItem('settings', '{{bad')
    expect(readSettings()).toEqual({ notificationsEnabled: false, locationMode: 'gps', manualCity: '' })
  })

  it('merges partial settings with defaults', () => {
    localStorage.setItem('settings', JSON.stringify({ notificationsEnabled: true }))
    expect(readSettings()).toEqual({ notificationsEnabled: true, locationMode: 'gps', manualCity: '' })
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
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npm test
```
Expected: Multiple errors — `../lib/storage` not found.

- [ ] **Step 3: Implement storage.js**

Create `src/lib/storage.js`:
```js
const SETTINGS_DEFAULTS = {
  notificationsEnabled: false,
  locationMode: 'gps',
  manualCity: '',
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
    typeof t.createdAt === 'string'
  )
}

function isValidRule(r) {
  return (
    r && typeof r.id === 'string' &&
    (r.direction === 'above' || r.direction === 'below') &&
    typeof r.temp === 'number' &&
    typeof r.message === 'string'
  )
}

function isValidCache(c) {
  return (
    c && typeof c.temp === 'number' &&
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
  if (!Array.isArray(data)) return []
  return data.filter(isValidRule)
}

export function writeWeatherRules(rules, onWriteError) {
  safeWrite('weatherRules', rules, onWriteError)
}

export function readSettings() {
  const data = safeRead('settings', {})
  if (typeof data !== 'object' || Array.isArray(data)) return { ...SETTINGS_DEFAULTS }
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
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test
```
Expected: All storage tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/lib/storage.js src/__tests__/storage.test.js src/__tests__/setup.js vite.config.js
git commit -m "feat: storage layer with schema validation and write-error callback"
```

---

## Task 3: Weather API

**Files:**
- Create: `src/lib/weather.js`
- Create: `src/__tests__/weather.test.js`

- [ ] **Step 1: Write failing tests**

Create `src/__tests__/weather.test.js`:
```js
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
})
```

- [ ] **Step 2: Run to confirm failure**

```bash
npm test
```
Expected: `../lib/weather` not found.

- [ ] **Step 3: Implement weather.js**

Create `src/lib/weather.js`:
```js
// WMO weather code → human label + icon name
const WMO_MAP = {
  0:  { condition: 'Clear sky',        icon: '01d' },
  1:  { condition: 'Mainly clear',     icon: '02d' },
  2:  { condition: 'Partly cloudy',    icon: '03d' },
  3:  { condition: 'Overcast',         icon: '04d' },
  45: { condition: 'Fog',              icon: '50d' },
  48: { condition: 'Icy fog',          icon: '50d' },
  51: { condition: 'Light drizzle',    icon: '09d' },
  61: { condition: 'Slight rain',      icon: '10d' },
  63: { condition: 'Moderate rain',    icon: '10d' },
  65: { condition: 'Heavy rain',       icon: '10d' },
  71: { condition: 'Slight snow',      icon: '13d' },
  80: { condition: 'Rain showers',     icon: '09d' },
  95: { condition: 'Thunderstorm',     icon: '11d' },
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
  return age > 60 * 60 * 1000
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test
```
Expected: All weather tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/lib/weather.js src/__tests__/weather.test.js
git commit -m "feat: weather API lib with Open-Meteo + geocoding + stale detection"
```

---

## Task 4: Rules Engine

**Files:**
- Create: `src/lib/rules.js`
- Create: `src/__tests__/rules.test.js`

- [ ] **Step 1: Write failing tests**

Create `src/__tests__/rules.test.js`:
```js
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
```

- [ ] **Step 2: Run to confirm failure**

```bash
npm test
```
Expected: `../lib/rules` not found.

- [ ] **Step 3: Implement rules.js**

Create `src/lib/rules.js`:
```js
const COOLDOWN_MS = 60 * 60 * 1000 // 1 hour

function isCooledDown(lastTriggeredAt, now) {
  if (!lastTriggeredAt) return true
  return now - new Date(lastTriggeredAt).getTime() >= COOLDOWN_MS
}

function matches(rule, temp) {
  if (rule.direction === 'above') return temp > rule.temp
  if (rule.direction === 'below') return temp < rule.temp
  return false
}

// Returns array of rules that should fire notifications right now.
// `now` is a timestamp (ms) — injectable for testing.
export function evaluateRules(temp, rules, now = Date.now()) {
  return rules.filter(r => matches(r, temp) && isCooledDown(r.lastTriggeredAt, now))
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test
```
Expected: All rules tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/lib/rules.js src/__tests__/rules.test.js
git commit -m "feat: weather rules engine with cooldown enforcement"
```

---

## Task 5: Notifications Library

**Files:**
- Create: `src/lib/notifications.js`
- Create: `src/__tests__/notifications.test.js`

- [ ] **Step 1: Write failing tests**

Create `src/__tests__/notifications.test.js`:
```js
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { requestPermission, fireNotification, isSupported } from '../lib/notifications'

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('isSupported', () => {
  it('returns true when Notification is in global scope', () => {
    global.Notification = class { static permission = 'default' }
    expect(isSupported()).toBe(true)
  })

  it('returns false when Notification is undefined', () => {
    const orig = global.Notification
    delete global.Notification
    expect(isSupported()).toBe(false)
    global.Notification = orig
  })
})

describe('requestPermission', () => {
  it('returns the permission result from Notification.requestPermission', async () => {
    global.Notification = {
      permission: 'default',
      requestPermission: vi.fn().mockResolvedValue('granted'),
    }
    expect(await requestPermission()).toBe('granted')
  })

  it('returns current permission without requesting when already granted', async () => {
    const requestSpy = vi.fn()
    global.Notification = { permission: 'granted', requestPermission: requestSpy }
    expect(await requestPermission()).toBe('granted')
    expect(requestSpy).not.toHaveBeenCalled()
  })

  it('returns "denied" without requesting when already denied', async () => {
    const requestSpy = vi.fn()
    global.Notification = { permission: 'denied', requestPermission: requestSpy }
    expect(await requestPermission()).toBe('denied')
    expect(requestSpy).not.toHaveBeenCalled()
  })
})

describe('fireNotification', () => {
  it('creates a Notification with correct title and body', () => {
    const NotifSpy = vi.fn()
    global.Notification = Object.assign(NotifSpy, { permission: 'granted' })
    fireNotification('Test Title', 'Test body')
    expect(NotifSpy).toHaveBeenCalledWith('Test Title', { body: 'Test body', icon: '/icon-192.png' })
  })

  it('does nothing when permission is not granted', () => {
    const NotifSpy = vi.fn()
    global.Notification = Object.assign(NotifSpy, { permission: 'denied' })
    fireNotification('Title', 'Body')
    expect(NotifSpy).not.toHaveBeenCalled()
  })
})
```

- [ ] **Step 2: Run to confirm failure**

```bash
npm test
```
Expected: `../lib/notifications` not found.

- [ ] **Step 3: Implement notifications.js**

Create `src/lib/notifications.js`:
```js
export function isSupported() {
  return typeof Notification !== 'undefined'
}

export async function requestPermission() {
  if (!isSupported()) return 'denied'
  if (Notification.permission !== 'default') return Notification.permission
  return Notification.requestPermission()
}

export function fireNotification(title, body) {
  if (!isSupported()) return
  if (Notification.permission !== 'granted') return
  new Notification(title, { body, icon: '/icon-192.png' })
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm test
```
Expected: All notification tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/lib/notifications.js src/__tests__/notifications.test.js
git commit -m "feat: notifications lib with permission guard and fireNotification"
```

---

## Task 6: Toast Context + Component

**Files:**
- Create: `src/context/ToastContext.jsx`
- Create: `src/components/Toast.jsx`

- [ ] **Step 1: Create ToastContext**

Create `src/context/ToastContext.jsx`:
```jsx
import { createContext, useContext, useState, useCallback } from 'react'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const addToast = useCallback((message, type = 'error') => {
    const id = crypto.randomUUID()
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id))
    }, 4000)
  }, [])

  return (
    <ToastContext.Provider value={{ toasts, addToast }}>
      {children}
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
```

- [ ] **Step 2: Create Toast component**

Create `src/components/Toast.jsx`:
```jsx
import { useToast } from '../context/ToastContext'

export default function Toast() {
  const { toasts } = useToast()
  if (toasts.length === 0) return null

  return (
    <div style={{
      position: 'fixed',
      bottom: '80px',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 1000,
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      width: '90%',
      maxWidth: '360px',
    }}>
      {toasts.map(t => (
        <div key={t.id} style={{
          background: t.type === 'error' ? '#e53e3e' : '#2d3748',
          color: '#fff',
          padding: '12px 16px',
          borderRadius: '8px',
          fontSize: '14px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
        }}>
          {t.message}
        </div>
      ))}
    </div>
  )
}
```

- [ ] **Step 3: Commit**

```bash
git add src/context/ToastContext.jsx src/components/Toast.jsx
git commit -m "feat: Toast context and component for in-app error messages"
```

---

## Task 7: App Shell + Bottom Nav

**Files:**
- Modify: `src/App.jsx`
- Modify: `src/main.jsx`
- Create: `src/components/BottomNav.jsx`
- Modify: `src/index.css`
- Create: `src/pages/Dashboard.jsx` (stub)
- Create: `src/pages/Tasks.jsx` (stub)
- Create: `src/pages/Settings.jsx` (stub)

- [ ] **Step 1: Create BottomNav**

Create `src/components/BottomNav.jsx`:
```jsx
import { NavLink } from 'react-router-dom'

export default function BottomNav() {
  const linkStyle = ({ isActive }) => ({
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '8px 0',
    textDecoration: 'none',
    color: isActive ? '#3182ce' : '#718096',
    fontSize: '12px',
    gap: '4px',
  })

  return (
    <nav style={{
      position: 'fixed',
      bottom: 0,
      left: 0,
      right: 0,
      height: '60px',
      background: '#fff',
      borderTop: '1px solid #e2e8f0',
      display: 'flex',
      zIndex: 100,
    }}>
      <NavLink to="/" end style={linkStyle}>
        <span style={{ fontSize: '20px' }}>🌤</span>
        <span>Dashboard</span>
      </NavLink>
      <NavLink to="/tasks" style={linkStyle}>
        <span style={{ fontSize: '20px' }}>✅</span>
        <span>Tasks</span>
      </NavLink>
      <NavLink to="/settings" style={linkStyle}>
        <span style={{ fontSize: '20px' }}>⚙️</span>
        <span>Settings</span>
      </NavLink>
    </nav>
  )
}
```

- [ ] **Step 2: Update App.jsx**

Replace `src/App.jsx` with:
```jsx
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { ToastProvider } from './context/ToastContext'
import Toast from './components/Toast'
import BottomNav from './components/BottomNav'
import Dashboard from './pages/Dashboard'
import Tasks from './pages/Tasks'
import Settings from './pages/Settings'

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <div style={{ paddingBottom: '60px', minHeight: '100vh', background: '#f7fafc' }}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
          <BottomNav />
          <Toast />
        </div>
      </BrowserRouter>
    </ToastProvider>
  )
}
```

- [ ] **Step 3: Update main.jsx**

Replace `src/main.jsx` with:
```jsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

- [ ] **Step 4: Replace index.css with mobile-first reset**

Replace `src/index.css` with:
```css
*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  background: #f7fafc;
  color: #2d3748;
  max-width: 480px;
  margin: 0 auto;
  -webkit-font-smoothing: antialiased;
}

button {
  cursor: pointer;
  border: none;
  background: none;
  font: inherit;
}

input, textarea, select {
  font: inherit;
}
```

- [ ] **Step 5: Create stub page files**

Create `src/pages/Dashboard.jsx`:
```jsx
export default function Dashboard() {
  return <div style={{ padding: '16px' }}><h1>Dashboard</h1></div>
}
```

Create `src/pages/Tasks.jsx`:
```jsx
export default function Tasks() {
  return <div style={{ padding: '16px' }}><h1>Tasks</h1></div>
}
```

Create `src/pages/Settings.jsx`:
```jsx
export default function Settings() {
  return <div style={{ padding: '16px' }}><h1>Settings</h1></div>
}
```

- [ ] **Step 6: Run dev server to verify routing and nav work**

```bash
npm run dev
```
Open `http://localhost:5173` — should see Dashboard with bottom nav. Clicking tabs should navigate between pages.

- [ ] **Step 7: Commit**

```bash
git add src/App.jsx src/main.jsx src/index.css src/components/BottomNav.jsx src/pages/Dashboard.jsx src/pages/Tasks.jsx src/pages/Settings.jsx
git commit -m "feat: app shell with React Router, bottom nav, and Toast integration"
```

---

## Task 8: Settings Screen

**Files:**
- Create: `src/hooks/useSettings.js`
- Create: `src/hooks/useWeatherRules.js`
- Modify: `src/pages/Settings.jsx`

- [ ] **Step 1: Create useSettings hook**

Create `src/hooks/useSettings.js`:
```js
import { useState, useCallback } from 'react'
import { readSettings, writeSettings } from '../lib/storage'
import { useToast } from '../context/ToastContext'

export function useSettings() {
  const [settings, setSettings] = useState(() => readSettings())
  const { addToast } = useToast()

  const updateSettings = useCallback((patch) => {
    setSettings(prev => {
      const next = { ...prev, ...patch }
      writeSettings(next, () => addToast('Failed to save settings'))
      return next
    })
  }, [addToast])

  return { settings, updateSettings }
}
```

- [ ] **Step 2: Create useWeatherRules hook**

Create `src/hooks/useWeatherRules.js`:
```js
import { useState, useCallback } from 'react'
import { readWeatherRules, writeWeatherRules } from '../lib/storage'
import { useToast } from '../context/ToastContext'

export function useWeatherRules() {
  const [rules, setRules] = useState(() => readWeatherRules())
  const { addToast } = useToast()

  const addRule = useCallback((rule) => {
    setRules(prev => {
      const next = [...prev, { ...rule, id: crypto.randomUUID(), lastTriggeredAt: null }]
      writeWeatherRules(next, () => addToast('Failed to save rule'))
      return next
    })
  }, [addToast])

  const deleteRule = useCallback((id) => {
    setRules(prev => {
      const next = prev.filter(r => r.id !== id)
      writeWeatherRules(next, () => addToast('Failed to save rules'))
      return next
    })
  }, [addToast])

  const updateLastTriggered = useCallback((id) => {
    setRules(prev => {
      const next = prev.map(r => r.id === id ? { ...r, lastTriggeredAt: new Date().toISOString() } : r)
      writeWeatherRules(next, () => {})
      return next
    })
  }, [])

  return { rules, addRule, deleteRule, updateLastTriggered }
}
```

- [ ] **Step 3: Implement Settings page**

Replace `src/pages/Settings.jsx` with:
```jsx
import { useState } from 'react'
import { useSettings } from '../hooks/useSettings'
import { useWeatherRules } from '../hooks/useWeatherRules'
import { requestPermission } from '../lib/notifications'

export default function Settings() {
  const { settings, updateSettings } = useSettings()
  const { rules, addRule, deleteRule } = useWeatherRules()
  const [newRule, setNewRule] = useState({ direction: 'above', temp: '', message: '' })
  const [permStatus, setPermStatus] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  )

  async function handleRequestPermission() {
    const result = await requestPermission()
    setPermStatus(result)
    updateSettings({ notificationsEnabled: result === 'granted' })
  }

  function handleAddRule(e) {
    e.preventDefault()
    const temp = parseFloat(newRule.temp)
    if (isNaN(temp) || !newRule.message.trim()) return
    addRule({ direction: newRule.direction, temp, message: newRule.message.trim() })
    setNewRule({ direction: 'above', temp: '', message: '' })
  }

  const sectionStyle = { padding: '16px', borderBottom: '1px solid #e2e8f0' }
  const labelStyle = { display: 'block', fontWeight: '600', marginBottom: '8px', color: '#4a5568' }
  const inputStyle = { width: '100%', padding: '8px 12px', border: '1px solid #cbd5e0', borderRadius: '6px', fontSize: '14px' }
  const btnPrimary = { background: '#3182ce', color: '#fff', padding: '8px 16px', borderRadius: '6px', fontSize: '14px' }

  return (
    <div>
      <div style={{ padding: '16px', background: '#fff', borderBottom: '1px solid #e2e8f0' }}>
        <h1 style={{ fontSize: '20px', fontWeight: '700' }}>Settings</h1>
      </div>

      {/* Notifications */}
      <div style={sectionStyle}>
        <span style={labelStyle}>Notifications</span>
        <p style={{ fontSize: '14px', color: '#718096', marginBottom: '8px' }}>
          Permission: <strong>{permStatus}</strong>
        </p>
        {permStatus !== 'granted' && permStatus !== 'unsupported' && (
          <button style={btnPrimary} onClick={handleRequestPermission}>
            Enable Notifications
          </button>
        )}
        {permStatus === 'granted' && (
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' }}>
            <input
              type="checkbox"
              checked={settings.notificationsEnabled}
              onChange={e => updateSettings({ notificationsEnabled: e.target.checked })}
            />
            Send weather alerts
          </label>
        )}
      </div>

      {/* Location */}
      <div style={sectionStyle}>
        <span style={labelStyle}>Location</span>
        <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
          {['gps', 'manual'].map(mode => (
            <button
              key={mode}
              onClick={() => updateSettings({ locationMode: mode })}
              style={{
                padding: '6px 16px', borderRadius: '6px', fontSize: '14px',
                background: settings.locationMode === mode ? '#3182ce' : '#edf2f7',
                color: settings.locationMode === mode ? '#fff' : '#4a5568',
              }}
            >
              {mode === 'gps' ? '📍 GPS' : '🏙 Manual'}
            </button>
          ))}
        </div>
        {settings.locationMode === 'manual' && (
          <input
            style={inputStyle}
            placeholder="City name (e.g. Tokyo)"
            value={settings.manualCity}
            onChange={e => updateSettings({ manualCity: e.target.value })}
          />
        )}
      </div>

      {/* Weather Rules */}
      <div style={sectionStyle}>
        <span style={labelStyle}>Weather Rules</span>
        {rules.length === 0 && (
          <p style={{ fontSize: '14px', color: '#a0aec0', marginBottom: '12px' }}>No rules yet.</p>
        )}
        {rules.map(r => (
          <div key={r.id} style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '10px', background: '#edf2f7', borderRadius: '6px', marginBottom: '8px',
          }}>
            <span style={{ fontSize: '14px' }}>
              Temp {r.direction} {r.temp}°C → "{r.message}"
            </span>
            <button onClick={() => deleteRule(r.id)} style={{ color: '#e53e3e', fontSize: '18px' }}>×</button>
          </div>
        ))}
        <form onSubmit={handleAddRule} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', gap: '8px' }}>
            <select
              value={newRule.direction}
              onChange={e => setNewRule(p => ({ ...p, direction: e.target.value }))}
              style={{ padding: '8px 12px', border: '1px solid #cbd5e0', borderRadius: '6px', fontSize: '14px' }}
            >
              <option value="above">Above</option>
              <option value="below">Below</option>
            </select>
            <input
              type="number"
              placeholder="°C"
              value={newRule.temp}
              onChange={e => setNewRule(p => ({ ...p, temp: e.target.value }))}
              style={{ padding: '8px 12px', border: '1px solid #cbd5e0', borderRadius: '6px', fontSize: '14px', width: '80px' }}
            />
          </div>
          <input
            placeholder="Message (e.g. Wear a coat)"
            value={newRule.message}
            onChange={e => setNewRule(p => ({ ...p, message: e.target.value }))}
            style={inputStyle}
          />
          <button type="submit" style={btnPrimary}>Add Rule</button>
        </form>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Run dev and verify Settings screen**

```bash
npm run dev
```
- Navigate to Settings via bottom nav
- Toggle GPS/Manual — manual shows city input
- Add a weather rule (e.g. above 30°C → "Wear sunscreen") — appears in list
- Delete a rule — disappears
- Click "Enable Notifications" — browser prompts for permission

- [ ] **Step 5: Run tests**

```bash
npm test
```
Expected: All tests still pass.

- [ ] **Step 6: Commit**

```bash
git add src/hooks/useSettings.js src/hooks/useWeatherRules.js src/pages/Settings.jsx
git commit -m "feat: settings screen with location, notification permission, and weather rules"
```

---

## Task 9: Tasks Screen

**Files:**
- Create: `src/hooks/useTasks.js`
- Modify: `src/pages/Tasks.jsx`

- [ ] **Step 1: Create useTasks hook**

Create `src/hooks/useTasks.js`:
```js
import { useState, useCallback, useEffect, useRef } from 'react'
import { readTasks, writeTasks } from '../lib/storage'
import { useToast } from '../context/ToastContext'
import { fireNotification } from '../lib/notifications'

export function useTasks() {
  const [tasks, setTasks] = useState(() => readTasks())
  const { addToast } = useToast()
  const timersRef = useRef({})

  function persist(next) {
    writeTasks(next, () => addToast('Failed to save tasks'))
  }

  const addTask = useCallback((text, dueDate = null) => {
    const task = {
      id: crypto.randomUUID(),
      text,
      completed: false,
      dueDate,
      createdAt: new Date().toISOString(),
    }
    setTasks(prev => {
      const next = [...prev, task]
      persist(next)
      return next
    })
  }, [])

  const updateTask = useCallback((id, patch) => {
    setTasks(prev => {
      const next = prev.map(t => t.id === id ? { ...t, ...patch } : t)
      persist(next)
      return next
    })
  }, [])

  const deleteTask = useCallback((id) => {
    clearTimeout(timersRef.current[id])
    setTasks(prev => {
      const next = prev.filter(t => t.id !== id)
      persist(next)
      return next
    })
  }, [])

  function scheduleReminder(task) {
    if (!task.dueDate || task.completed) return
    const msUntilDue = new Date(task.dueDate).getTime() - Date.now()
    if (msUntilDue <= 0) return
    clearTimeout(timersRef.current[task.id])
    timersRef.current[task.id] = setTimeout(() => {
      fireNotification('Reminder', task.text)
    }, msUntilDue)
  }

  // On mount: handle missed reminders and schedule future ones
  useEffect(() => {
    const now = Date.now()
    const overdue = tasks.filter(t => !t.completed && t.dueDate && new Date(t.dueDate).getTime() <= now)

    if (overdue.length === 1) {
      addToast(`Overdue: ${overdue[0].text}`, 'info')
    } else if (overdue.length > 1) {
      addToast(`${overdue.length} overdue tasks`, 'info')
    }

    tasks.forEach(scheduleReminder)

    return () => {
      Object.values(timersRef.current).forEach(clearTimeout)
    }
  }, []) // run once on mount only

  return { tasks, addTask, updateTask, deleteTask }
}
```

- [ ] **Step 2: Implement Tasks page**

Replace `src/pages/Tasks.jsx` with:
```jsx
import { useState } from 'react'
import { useTasks } from '../hooks/useTasks'

function isToday(dateStr) {
  if (!dateStr) return false
  const d = new Date(dateStr)
  const today = new Date()
  return d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate()
}

function isOverdue(dateStr, completed) {
  if (!dateStr || completed) return false
  return new Date(dateStr).getTime() < Date.now()
}

export default function Tasks() {
  const { tasks, addTask, updateTask, deleteTask } = useTasks()
  const [filter, setFilter] = useState('All')
  const [newText, setNewText] = useState('')
  const [newDue, setNewDue] = useState('')
  const [editId, setEditId] = useState(null)
  const [editText, setEditText] = useState('')
  const [showCompleted, setShowCompleted] = useState(true)

  const filtered = tasks.filter(t => {
    if (filter === 'Today') return isToday(t.dueDate) && !t.completed
    if (filter === 'Completed') return t.completed
    return true
  })

  const incomplete = filtered.filter(t => !t.completed)
  const completed = filtered.filter(t => t.completed)

  function handleAdd(e) {
    e.preventDefault()
    if (!newText.trim()) return
    addTask(newText.trim(), newDue || null)
    setNewText('')
    setNewDue('')
  }

  const pill = (label) => ({
    padding: '6px 16px', borderRadius: '20px', fontSize: '13px', fontWeight: '500',
    background: filter === label ? '#3182ce' : '#edf2f7',
    color: filter === label ? '#fff' : '#4a5568',
    marginRight: '8px',
  })

  const inputStyle = { padding: '8px 12px', border: '1px solid #cbd5e0', borderRadius: '6px', fontSize: '14px' }

  return (
    <div>
      <div style={{ padding: '16px', background: '#fff', borderBottom: '1px solid #e2e8f0' }}>
        <h1 style={{ fontSize: '20px', fontWeight: '700' }}>Tasks</h1>
        <div style={{ marginTop: '12px' }}>
          {['All', 'Today', 'Completed'].map(f => (
            <button key={f} style={pill(f)} onClick={() => setFilter(f)}>{f}</button>
          ))}
        </div>
      </div>

      {/* Add task form */}
      <form onSubmit={handleAdd} style={{ padding: '16px', background: '#fff', borderBottom: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <input
          style={{ ...inputStyle, width: '100%' }}
          placeholder="New task..."
          value={newText}
          onChange={e => setNewText(e.target.value)}
        />
        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            type="datetime-local"
            style={{ ...inputStyle, flex: 1 }}
            value={newDue}
            onChange={e => setNewDue(e.target.value)}
          />
          <button type="submit" style={{ background: '#3182ce', color: '#fff', padding: '8px 16px', borderRadius: '6px', fontSize: '14px' }}>
            Add
          </button>
        </div>
      </form>

      {/* Task list */}
      <div style={{ padding: '16px' }}>
        {incomplete.map(t => (
          <div key={t.id} style={{
            display: 'flex', alignItems: 'flex-start', gap: '10px',
            padding: '12px', background: '#fff', borderRadius: '8px', marginBottom: '8px',
            border: `1px solid ${isOverdue(t.dueDate, t.completed) ? '#fc8181' : '#e2e8f0'}`,
          }}>
            <input
              type="checkbox"
              checked={t.completed}
              onChange={() => updateTask(t.id, { completed: !t.completed })}
              style={{ marginTop: '2px', width: '16px', height: '16px' }}
            />
            <div style={{ flex: 1 }}>
              {editId === t.id ? (
                <input
                  style={{ ...inputStyle, width: '100%' }}
                  value={editText}
                  onChange={e => setEditText(e.target.value)}
                  onBlur={() => { updateTask(t.id, { text: editText }); setEditId(null) }}
                  onKeyDown={e => e.key === 'Enter' && (updateTask(t.id, { text: editText }), setEditId(null))}
                  autoFocus
                />
              ) : (
                <p
                  style={{ fontSize: '15px', cursor: 'text' }}
                  onClick={() => { setEditId(t.id); setEditText(t.text) }}
                >
                  {t.text}
                </p>
              )}
              {t.dueDate && (
                <p style={{ fontSize: '12px', color: isOverdue(t.dueDate, t.completed) ? '#e53e3e' : '#a0aec0', marginTop: '4px' }}>
                  {isOverdue(t.dueDate, t.completed) ? '⚠ Overdue · ' : ''}
                  {new Date(t.dueDate).toLocaleString()}
                </p>
              )}
            </div>
            <button onClick={() => deleteTask(t.id)} style={{ color: '#e53e3e', fontSize: '18px', padding: '0 4px' }}>×</button>
          </div>
        ))}

        {/* Completed section */}
        {completed.length > 0 && (
          <>
            <button
              onClick={() => setShowCompleted(p => !p)}
              style={{ fontSize: '13px', color: '#a0aec0', marginBottom: '8px' }}
            >
              {showCompleted ? '▼' : '▶'} Completed ({completed.length})
            </button>
            {showCompleted && completed.map(t => (
              <div key={t.id} style={{
                display: 'flex', alignItems: 'center', gap: '10px',
                padding: '12px', background: '#f7fafc', borderRadius: '8px', marginBottom: '8px',
                border: '1px solid #e2e8f0', opacity: 0.7,
              }}>
                <input
                  type="checkbox"
                  checked={t.completed}
                  onChange={() => updateTask(t.id, { completed: false })}
                  style={{ width: '16px', height: '16px' }}
                />
                <p style={{ flex: 1, fontSize: '15px', textDecoration: 'line-through', color: '#a0aec0' }}>{t.text}</p>
                <button onClick={() => deleteTask(t.id)} style={{ color: '#e53e3e', fontSize: '18px' }}>×</button>
              </div>
            ))}
          </>
        )}

        {filtered.length === 0 && (
          <p style={{ textAlign: 'center', color: '#a0aec0', marginTop: '32px' }}>No tasks here.</p>
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Run dev and verify Tasks screen**

```bash
npm run dev
```
- Add a task with a due date set in the past — should show red border + "⚠ Overdue"
- Check the All / Today / Completed filters
- Mark a task complete — moves to Completed section
- Collapse/expand completed section
- Delete a task

- [ ] **Step 4: Run tests**

```bash
npm test
```
Expected: All tests still pass.

- [ ] **Step 5: Commit**

```bash
git add src/hooks/useTasks.js src/pages/Tasks.jsx
git commit -m "feat: tasks screen with filters, reminders, overdue highlights, collapsible completed"
```

---

## Task 10: Weather Hook + Dashboard Screen

**Files:**
- Create: `src/hooks/useWeather.js`
- Modify: `src/pages/Dashboard.jsx`

- [ ] **Step 1: Create useWeather hook**

Create `src/hooks/useWeather.js`:
```js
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
```

- [ ] **Step 2: Implement Dashboard page**

Replace `src/pages/Dashboard.jsx` with:
```jsx
import { useEffect } from 'react'
import { useWeather } from '../hooks/useWeather'
import { useWeatherRules } from '../hooks/useWeatherRules'
import { useTasks } from '../hooks/useTasks'
import { evaluateRules } from '../lib/rules'
import { fireNotification } from '../lib/notifications'
import { readSettings } from '../lib/storage'
import { isStale } from '../lib/weather'

const ICON_BASE = 'https://openweathermap.org/img/wn/'

function WeatherCard({ cache, loading, error, onRefresh }) {
  const stale = cache && isStale(cache.fetchedAt)

  if (loading) return (
    <div style={{ padding: '24px', textAlign: 'center', color: '#718096' }}>Loading weather...</div>
  )

  if (error && !cache) return (
    <div style={{ padding: '24px', textAlign: 'center', color: '#e53e3e' }}>
      <p>{error}</p>
      <button onClick={onRefresh} style={{ marginTop: '8px', color: '#3182ce' }}>Retry</button>
    </div>
  )

  if (!cache) return null

  return (
    <div style={{ padding: '24px', background: '#ebf8ff', borderRadius: '12px', margin: '16px', textAlign: 'center' }}>
      <img
        src={`${ICON_BASE}${cache.icon}@2x.png`}
        alt={cache.condition}
        style={{ width: '64px', height: '64px' }}
      />
      <p style={{ fontSize: '48px', fontWeight: '700', color: '#2b6cb0' }}>{Math.round(cache.temp)}°C</p>
      <p style={{ color: '#4a5568', marginTop: '4px' }}>{cache.condition}</p>
      <p style={{ fontSize: '12px', color: stale ? '#e53e3e' : '#a0aec0', marginTop: '8px' }}>
        {stale ? '⚠ Outdated · ' : ''}Last updated: {new Date(cache.fetchedAt).toLocaleTimeString()}
      </p>
      <button onClick={onRefresh} style={{ marginTop: '8px', fontSize: '13px', color: '#3182ce' }}>
        ↻ Refresh
      </button>
    </div>
  )
}

export default function Dashboard() {
  const { cache, loading, error, refresh } = useWeather()
  const { rules, updateLastTriggered } = useWeatherRules()
  const { tasks } = useTasks()

  // Evaluate rules and fire notifications when weather data changes
  useEffect(() => {
    if (!cache) return
    const settings = readSettings()
    if (!settings.notificationsEnabled) return
    const triggered = evaluateRules(cache.temp, rules)
    triggered.forEach(r => {
      fireNotification('Weather Alert', r.message)
      updateLastTriggered(r.id)
    })
  }, [cache])

  const today = new Date()
  const todayTasks = tasks.filter(t => {
    if (t.completed) return false
    if (!t.dueDate) return false
    const d = new Date(t.dueDate)
    return d.getFullYear() === today.getFullYear() &&
      d.getMonth() === today.getMonth() &&
      d.getDate() === today.getDate()
  })

  const smartMessage = cache
    ? (evaluateRules(cache.temp, rules)[0]?.message ?? null)
    : null

  return (
    <div>
      <div style={{ padding: '16px', background: '#fff', borderBottom: '1px solid #e2e8f0' }}>
        <h1 style={{ fontSize: '20px', fontWeight: '700' }}>Dashboard</h1>
      </div>

      <WeatherCard cache={cache} loading={loading} error={error} onRefresh={refresh} />

      {smartMessage && (
        <div style={{
          margin: '0 16px 16px', padding: '12px 16px',
          background: '#fefcbf', borderRadius: '8px',
          border: '1px solid #f6e05e', fontSize: '15px', color: '#744210',
        }}>
          💡 {smartMessage}
        </div>
      )}

      <div style={{ padding: '0 16px 16px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: '600', color: '#4a5568', marginBottom: '12px' }}>
          Today's Tasks
        </h2>
        {todayTasks.length === 0 && (
          <p style={{ color: '#a0aec0', fontSize: '14px' }}>Nothing due today.</p>
        )}
        {todayTasks.map(t => (
          <div key={t.id} style={{
            padding: '10px 12px', background: '#fff', borderRadius: '8px',
            border: '1px solid #e2e8f0', marginBottom: '8px', fontSize: '14px',
          }}>
            {t.text}
          </div>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Run dev and verify Dashboard**

```bash
npm run dev
```
- Dashboard fetches weather on load (browser prompts for location)
- Temperature, condition, icon, last-updated timestamp display
- Any matching weather rules show as smart message
- Today's tasks appear below the weather card
- Stale data shows "⚠ Outdated" label

- [ ] **Step 4: Run tests**

```bash
npm test
```
Expected: All tests still pass.

- [ ] **Step 5: Commit**

```bash
git add src/hooks/useWeather.js src/pages/Dashboard.jsx
git commit -m "feat: dashboard with live weather, smart alerts, and today's tasks"
```

---

## Task 11: PWA Manifest + Service Worker

**Files:**
- Create: `public/manifest.json`
- Create: `public/sw.js`
- Modify: `index.html`
- Modify: `src/main.jsx`

- [ ] **Step 1: Create PWA manifest**

Create `public/manifest.json`:
```json
{
  "name": "Smart Assistant",
  "short_name": "Smart",
  "description": "Weather alerts and task reminders",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#f7fafc",
  "theme_color": "#3182ce",
  "orientation": "portrait",
  "icons": [
    { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

- [ ] **Step 2: Create placeholder icons**

Place any 192×192 PNG as `public/icon-192.png` and any 512×512 PNG as `public/icon-512.png`. A quick option: use https://favicon.io/favicon-generator/ to generate and download them.

- [ ] **Step 3: Create service worker**

Create `public/sw.js`:
```js
const CACHE_NAME = 'smart-assistant-v1'

self.addEventListener('install', e => {
  self.skipWaiting()
})

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  )
  self.clients.claim()
})

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return
  if (e.request.url.includes('open-meteo.com')) return

  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached
      return fetch(e.request).then(res => {
        if (res.ok) {
          const clone = res.clone()
          caches.open(CACHE_NAME).then(cache => cache.put(e.request, clone))
        }
        return res
      })
    })
  )
})
```

- [ ] **Step 4: Register service worker in main.jsx**

Replace `src/main.jsx` with:
```jsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

- [ ] **Step 5: Add manifest and meta tags to index.html**

In `index.html`, add inside `<head>` after the existing meta tags:
```html
<link rel="manifest" href="/manifest.json" />
<meta name="theme-color" content="#3182ce" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="default" />
```

- [ ] **Step 6: Build and verify**

```bash
npm run build
```
Expected: Build completes in `dist/` with no errors.

- [ ] **Step 7: Run tests**

```bash
npm test
```
Expected: All tests pass.

- [ ] **Step 8: Commit**

```bash
git add public/manifest.json public/sw.js public/icon-192.png public/icon-512.png index.html src/main.jsx
git commit -m "feat: PWA manifest and service worker for offline shell support"
```

---

## Task 12: Final Verification

- [ ] **Step 1: Full test run**

```bash
npm test
```
Expected: All tests in storage, weather, rules, notifications pass.

- [ ] **Step 2: Manual smoke test — Dashboard**
- Weather loads and displays temp + icon
- "Last updated" timestamp shows
- Stale label appears if weatherCache is >60 min old (manually edit `fetchedAt` in localStorage)
- Smart message appears when a matching rule exists

- [ ] **Step 3: Manual smoke test — Tasks**
- Add task with past due date → red border + "⚠ Overdue" label
- Add task with future due date → normal border
- Toggle All / Today / Completed filters
- Check/uncheck tasks, delete tasks
- Completed section collapses/expands

- [ ] **Step 4: Manual smoke test — Settings**
- Switch location mode to Manual, enter a city name, return to Dashboard and refresh
- Add a weather rule, return to Dashboard — smart message shows if rule matches
- Enable notifications, check permission status shows "granted"
- Disable "Send weather alerts" toggle → alerts stop firing

- [ ] **Step 5: Missed reminder test**
- Add a task with a due date 1 minute ago, reload the page
- Toast should appear: "Overdue: [task name]"
- Add 3 tasks all overdue, reload
- Toast should show: "3 overdue tasks"

- [ ] **Step 6: Final build**

```bash
npm run build
```

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore: final build verification — all features complete"
```

---

## Deploy to Vercel

- [ ] Push repository to GitHub:
  ```bash
  git remote add origin <your-github-repo-url>
  git push -u origin main
  ```
- [ ] Go to vercel.com → Add New Project → Import your GitHub repo
- [ ] Framework preset: Vite (auto-detected)
- [ ] Build command: `npm run build` | Output directory: `dist`
- [ ] Click Deploy
- [ ] Open the Vercel URL on Android Chrome → tap "Add to Home Screen" to install as PWA
