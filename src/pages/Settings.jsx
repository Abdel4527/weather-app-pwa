import { useState } from 'react'
import { useSettings } from '../hooks/useSettings'
import { useWeatherRules } from '../hooks/useWeatherRules'
import { requestPermission } from '../lib/notifications'
import { fahrenheitToCelsius, formatRuleCondition } from '../lib/temperature'
import './Settings.css'

export default function Settings() {
  const { settings, updateSettings } = useSettings()
  const { rules, addRule, deleteRule } = useWeatherRules()
  const [newRule, setNewRule] = useState({ direction: 'above', temp: '', tempMin: '', tempMax: '', message: '' })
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
    if (!newRule.message.trim()) { setRuleError('Enter a message'); return }

    if (newRule.direction === 'between') {
      const min = parseFloat(newRule.tempMin)
      const max = parseFloat(newRule.tempMax)
      if (isNaN(min)) { setRuleError('Enter a Min temperature'); return }
      if (isNaN(max)) { setRuleError('Enter a Max temperature'); return }
      if (min >= max) { setRuleError('Min must be less than Max'); return }
      setRuleError('')
      const minC = settings.unit === 'fahrenheit' ? fahrenheitToCelsius(min) : min
      const maxC = settings.unit === 'fahrenheit' ? fahrenheitToCelsius(max) : max
      addRule({ direction: 'between', tempMin: minC, tempMax: maxC, message: newRule.message.trim() })
    } else {
      const temp = parseFloat(newRule.temp)
      if (isNaN(temp)) { setRuleError('Enter a valid temperature'); return }
      setRuleError('')
      const tempC = settings.unit === 'fahrenheit' ? fahrenheitToCelsius(temp) : temp
      addRule({ direction: newRule.direction, temp: tempC, message: newRule.message.trim() })
    }
    setNewRule({ direction: 'above', temp: '', tempMin: '', tempMax: '', message: '' })
  }

  const permLabel =
    permStatus === 'granted' ? 'Allowed' :
    permStatus === 'denied'  ? 'Blocked' :
    permStatus === 'unsupported' ? 'Unsupported' : 'Not set'

  const permClass =
    permStatus === 'granted' ? 'perm-badge granted' :
    permStatus === 'denied'  ? 'perm-badge denied' : 'perm-badge'

  return (
    <div className="settings-page">
      <div className="settings-header">
        <h1 className="settings-title">Settings</h1>
      </div>

      {/* Notifications */}
      <section className="settings-section" aria-labelledby="notif-heading">
        <p id="notif-heading" className="settings-section-label">Notifications</p>
        <div className="settings-card">
          <div className="settings-row">
            <span className="row-label">Allow Notifications</span>
            <div className="row-right">
              <span className={permClass}>{permLabel}</span>
              {permStatus !== 'granted' && permStatus !== 'unsupported' && (
                <button className="btn-enable" onClick={handleRequestPermission}>
                  Enable
                </button>
              )}
            </div>
          </div>

          {permStatus === 'granted' && (
            <div className="settings-row">
              <label className="row-label" htmlFor="notif-toggle">Weather alerts</label>
              <label className="toggle">
                <input
                  id="notif-toggle"
                  type="checkbox"
                  checked={settings.notificationsEnabled}
                  onChange={e => updateSettings({ notificationsEnabled: e.target.checked })}
                />
                <span className="toggle-track" />
              </label>
            </div>
          )}
        </div>
      </section>

      {/* Location */}
      <section className="settings-section" aria-labelledby="location-heading">
        <p id="location-heading" className="settings-section-label">Location</p>
        <div className="settings-card">
          <div className="settings-row">
            <span className="row-label">Source</span>
            <div className="segmented" role="group" aria-label="Location source">
              {['gps', 'manual'].map(mode => (
                <button
                  key={mode}
                  className={`segmented-btn${settings.locationMode === mode ? ' active' : ''}`}
                  onClick={() => updateSettings({ locationMode: mode })}
                  aria-pressed={settings.locationMode === mode}
                >
                  {mode === 'gps' ? 'GPS' : 'Manual'}
                </button>
              ))}
            </div>
          </div>

          {settings.locationMode === 'manual' && (
            <div className="city-input-row">
              <label htmlFor="manual-city">City</label>
              <input
                id="manual-city"
                className="city-input"
                placeholder="e.g. Tokyo"
                value={settings.manualCity}
                onChange={e => updateSettings({ manualCity: e.target.value })}
              />
            </div>
          )}
        </div>
      </section>

      {/* Units */}
      <section className="settings-section" aria-labelledby="units-heading">
        <p id="units-heading" className="settings-section-label">Units</p>
        <div className="settings-card">
          <div className="settings-row">
            <span className="row-label">Temperature</span>
            <div className="segmented" role="group" aria-label="Temperature unit">
              {['celsius', 'fahrenheit'].map(u => (
                <button
                  key={u}
                  className={`segmented-btn${settings.unit === u ? ' active' : ''}`}
                  onClick={() => updateSettings({ unit: u })}
                  aria-pressed={settings.unit === u}
                >
                  {u === 'celsius' ? '°C' : '°F'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Weather Rules */}
      <section className="settings-section" aria-labelledby="rules-heading">
        <p id="rules-heading" className="settings-section-label">Weather Rules</p>
        <div className="settings-card">
          {rules.length === 0 && (
            <p className="rules-empty">No rules yet — add one below.</p>
          )}

          {rules.map(r => (
            <div key={r.id} className="rule-item">
              <span className="rule-dot" aria-hidden="true" />
              <div className="rule-body">
                <div className="rule-message">{r.message}</div>
                <div className="rule-condition">
                  {formatRuleCondition(r, settings.unit)}
                </div>
              </div>
              <button
                className="rule-delete"
                onClick={() => deleteRule(r.id)}
                aria-label={`Delete rule: ${r.message}`}
              >
                ×
              </button>
            </div>
          ))}

          <form className="form-section" onSubmit={handleAddRule}>
            <div className="form-row">
              <select
                className="field field-select"
                value={newRule.direction}
                onChange={e => setNewRule(p => ({ ...p, direction: e.target.value }))}
                aria-label="Temperature direction"
              >
                <option value="above">Above</option>
                <option value="below">Below</option>
                <option value="between">Between</option>
              </select>

              {newRule.direction === 'between' ? (
                <>
                  <label className="between-label" htmlFor="rule-temp-min">Min</label>
                  <input
                    id="rule-temp-min"
                    className="field field-temp"
                    type="number"
                    placeholder={settings.unit === 'fahrenheit' ? '°F' : '°C'}
                    value={newRule.tempMin}
                    onChange={e => setNewRule(p => ({ ...p, tempMin: e.target.value }))}
                    aria-label="Minimum temperature"
                  />
                  <span className="between-and">and</span>
                  <label className="between-label" htmlFor="rule-temp-max">Max</label>
                  <input
                    id="rule-temp-max"
                    className="field field-temp"
                    type="number"
                    placeholder={settings.unit === 'fahrenheit' ? '°F' : '°C'}
                    value={newRule.tempMax}
                    onChange={e => setNewRule(p => ({ ...p, tempMax: e.target.value }))}
                    aria-label="Maximum temperature"
                  />
                </>
              ) : (
                <input
                  className="field field-temp"
                  type="number"
                  placeholder={settings.unit === 'fahrenheit' ? '°F' : '°C'}
                  value={newRule.temp}
                  onChange={e => setNewRule(p => ({ ...p, temp: e.target.value }))}
                  aria-label="Temperature threshold"
                />
              )}
            </div>
            <input
              className="field field-message"
              placeholder="Message — e.g. Wear a coat"
              value={newRule.message}
              onChange={e => setNewRule(p => ({ ...p, message: e.target.value }))}
              aria-label="Notification message"
            />
            {ruleError && <p className="form-error" role="alert">{ruleError}</p>}
            <button type="submit" className="btn-add">Add Rule</button>
          </form>
        </div>
      </section>
    </div>
  )
}
