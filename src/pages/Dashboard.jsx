import { useEffect, useRef } from 'react'
import { useWeather } from '../hooks/useWeather'
import { useWeatherRules } from '../hooks/useWeatherRules'
import { useTasks } from '../hooks/useTasks'
import { useSettings } from '../hooks/useSettings'
import { evaluateRules } from '../lib/rules'
import { fireNotification } from '../lib/notifications'
import { isStale } from '../lib/weather'
import { formatTemp } from '../lib/temperature'
import { useToast } from '../context/ToastContext'

const ICON_BASE = 'https://openweathermap.org/img/wn/'

function WeatherCard({ cache, loading, error, onRefresh, unit }) {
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
      <p style={{ fontSize: '48px', fontWeight: '700', color: '#2b6cb0' }}>{formatTemp(cache.temp, unit)}</p>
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
  const { settings } = useSettings()
  const { addToast } = useToast()
  // Tracks which rules have already fired for the current weather fetch.
  // Keyed by cache.fetchedAt so the set resets when new weather data arrives.
  // Prevents duplicate toasts from React Strict Mode double-invocation and
  // from the rules re-render triggered by updateLastTriggered.
  const firedAlertsRef = useRef({ fetchedAt: null, ruleIds: new Set() })

  // Evaluate rules and fire notifications when weather data or rules change
  useEffect(() => {
    if (!cache) return
    if (!settings.notificationsEnabled) return

    if (firedAlertsRef.current.fetchedAt !== cache.fetchedAt) {
      firedAlertsRef.current = { fetchedAt: cache.fetchedAt, ruleIds: new Set() }
    }

    const triggered = evaluateRules(cache.temp, rules)
    triggered.forEach(r => {
      if (firedAlertsRef.current.ruleIds.has(r.id)) return
      firedAlertsRef.current.ruleIds.add(r.id)
      fireNotification('Weather Alert', r.message)
      addToast(`Weather alert: ${r.message}`)
      updateLastTriggered(r.id)
    })
  }, [cache, rules, settings.notificationsEnabled])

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

      <WeatherCard cache={cache} loading={loading} error={error} onRefresh={refresh} unit={settings.unit} />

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
