import { useState } from 'react'
import { useSettings } from '../hooks/useSettings'
import { useWeatherRules } from '../hooks/useWeatherRules'
import { requestPermission } from '../lib/notifications'

export default function Settings() {
  const { settings, updateSettings } = useSettings()
  const { rules, addRule, deleteRule } = useWeatherRules()
  const [newRule, setNewRule] = useState({ direction: 'above', temp: '', message: '' })
  const [ruleError, setRuleError] = useState('')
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
    if (isNaN(temp)) { setRuleError('Enter a valid temperature'); return }
    if (!newRule.message.trim()) { setRuleError('Enter a message'); return }
    setRuleError('')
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
        <p style={labelStyle}>Notifications</p>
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
        <p style={labelStyle}>Location</p>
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
          <>
            <label htmlFor="manual-city" style={{ ...labelStyle, fontWeight: 'normal', fontSize: '13px' }}>City name</label>
            <input
              id="manual-city"
              style={inputStyle}
              placeholder="e.g. Tokyo"
              value={settings.manualCity}
              onChange={e => updateSettings({ manualCity: e.target.value })}
            />
          </>
        )}
      </div>

      {/* Weather Rules */}
      <div style={sectionStyle}>
        <p style={labelStyle}>Weather Rules</p>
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
            <button
              onClick={() => deleteRule(r.id)}
              style={{ color: '#e53e3e', fontSize: '18px' }}
              aria-label={`Delete rule: ${r.message}`}
            >×</button>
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
          {ruleError && <p style={{ color: '#e53e3e', fontSize: '13px' }}>{ruleError}</p>}
          <button type="submit" style={btnPrimary}>Add Rule</button>
        </form>
      </div>
    </div>
  )
}
