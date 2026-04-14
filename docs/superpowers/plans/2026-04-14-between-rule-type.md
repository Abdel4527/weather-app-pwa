# Between Rule Type Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `between` rule type to the weather rule system so users can define non-overlapping temperature bands.

**Architecture:** Additive schema — `between` rules store `tempMin`/`tempMax` in Celsius; `above`/`below` rules keep their existing `temp` field unchanged. `evaluateRules` returns the first matching rule only (was: all matches). All unit conversion happens at the display/input boundary in Settings.jsx.

**Tech Stack:** React 18, Vitest, localStorage

---

## File map

| File | Change |
|------|--------|
| `src/lib/rules.js` | Update `matches` for half-open boundaries and `between`; change `evaluateRules` to first-match-only |
| `src/lib/storage.js` | Update `isValidRule` to validate `between` shape |
| `src/lib/temperature.js` | Add `formatRuleCondition(rule, unit)` helper |
| `src/pages/Settings.jsx` | Add Between option, dynamic form layout, updated rule display |
| `src/__tests__/rules.test.js` | Update boundary test; add `between` tests; add first-match-only tests |
| `src/__tests__/storage.test.js` | Add `between` rule validation tests |
| `src/__tests__/temperature.test.js` | Add `formatRuleCondition` tests |

---

## Task 1: Update rules.js — boundary semantics, `between` type, first-match-only

**Files:**
- Modify: `src/lib/rules.js`
- Modify: `src/__tests__/rules.test.js`

### Background

The current `above` rule uses `temp > rule.temp` (exclusive). The new spec requires `>=` (inclusive). The test "does not fire when temp equals threshold exactly" currently asserts `evaluateRules(25, [rule()], now)` returns length 0 — this must be updated to assert length 1.

`evaluateRules` currently uses `.filter()` (returns all matches). It must change to return only the first match.

---

- [ ] **Step 1: Add new failing tests**

In `src/__tests__/rules.test.js`, add a `betweenRule` helper after the existing `rule` helper, and add all new test cases inside the existing `describe('evaluateRules', ...)` block:

```js
function betweenRule(overrides = {}) {
  return {
    id: '1',
    direction: 'between',
    tempMin: 10,
    tempMax: 20,
    message: 'Cool',
    lastTriggeredAt: null,
    ...overrides,
  }
}
```

New tests to add inside the `describe('evaluateRules', ...)` block:

```js
  // --- above boundary (inclusive) ---
  it('fires when temp equals above threshold exactly (inclusive boundary)', () => {
    expect(evaluateRules(25, [rule()], now)).toHaveLength(1)
  })

  // --- between ---
  it('between rule matches temp at exactly tempMin (inclusive)', () => {
    expect(evaluateRules(10, [betweenRule()], now)).toHaveLength(1)
  })

  it('between rule does not match temp at exactly tempMax (exclusive)', () => {
    expect(evaluateRules(20, [betweenRule()], now)).toHaveLength(0)
  })

  it('between rule matches temp strictly inside the range', () => {
    expect(evaluateRules(15, [betweenRule()], now)).toHaveLength(1)
  })

  it('between rule does not match temp below tempMin', () => {
    expect(evaluateRules(9, [betweenRule()], now)).toHaveLength(0)
  })

  it('between rule does not match temp above tempMax', () => {
    expect(evaluateRules(21, [betweenRule()], now)).toHaveLength(0)
  })

  // --- first-match-only ---
  it('returns only the first matching rule when multiple rules match', () => {
    const rules = [
      rule({ id: '1', direction: 'above', temp: 10, message: 'First' }),
      rule({ id: '2', direction: 'above', temp: 5, message: 'Second' }),
    ]
    const result = evaluateRules(20, rules, now)
    expect(result).toHaveLength(1)
    expect(result[0].message).toBe('First')
  })

  it('skips cooled-down first rule and returns second match if eligible', () => {
    const recent = new Date(now - 30 * 60 * 1000).toISOString()
    const rules = [
      rule({ id: '1', direction: 'above', temp: 10, message: 'First', lastTriggeredAt: recent }),
      rule({ id: '2', direction: 'above', temp: 5, message: 'Second' }),
    ]
    const result = evaluateRules(20, rules, now)
    expect(result).toHaveLength(1)
    expect(result[0].message).toBe('Second')
  })
```

- [ ] **Step 2: Update the conflicting existing test**

Find and replace this test (line ~33 in rules.test.js):

```js
  it('does not fire when temp equals threshold exactly (strict comparison)', () => {
    expect(evaluateRules(25, [rule()], now)).toHaveLength(0)
  })
```

Replace with:

```js
  it('does not fire when temp is strictly below above-threshold', () => {
    expect(evaluateRules(24, [rule()], now)).toHaveLength(0)
  })
```

- [ ] **Step 3: Run tests to confirm failures**

```bash
npm test -- src/__tests__/rules.test.js
```

Expected: several failures — new `between` tests fail because `between` is not implemented; the new `above` boundary test may fail depending on current implementation; first-match tests fail because `filter` returns all matches. Failures should all be assertion failures, not import errors.

- [ ] **Step 4: Update `src/lib/rules.js`**

Replace the entire file:

```js
const COOLDOWN_MS = 60 * 60 * 1000 // 1 hour

function isCooledDown(lastTriggeredAt, now) {
  if (!lastTriggeredAt) return true
  return now - new Date(lastTriggeredAt).getTime() >= COOLDOWN_MS
}

function matches(rule, temp) {
  if (rule.direction === 'above')   return temp >= rule.temp
  if (rule.direction === 'below')   return temp < rule.temp
  if (rule.direction === 'between') return temp >= rule.tempMin && temp < rule.tempMax
  return false
}

// Returns a single-element array containing the first rule that matches and
// has cooled down, or an empty array if none qualify.
// `now` is injectable for testing.
export function evaluateRules(temp, rules, now = Date.now()) {
  const match = rules.find(r => matches(r, temp) && isCooledDown(r.lastTriggeredAt, now))
  return match ? [match] : []
}
```

- [ ] **Step 5: Run tests to confirm all pass**

```bash
npm test -- src/__tests__/rules.test.js
```

Expected: all tests pass (including updated boundary test and all new tests).

- [ ] **Step 6: Run full suite to check for regressions**

```bash
npm test
```

Expected: all 79+ tests pass.

- [ ] **Step 7: Commit**

```bash
git add src/lib/rules.js src/__tests__/rules.test.js
git commit -m "feat: add between rule type and first-match-only evaluation"
```

---

## Task 2: Update storage.js — validate `between` rules

**Files:**
- Modify: `src/lib/storage.js`
- Modify: `src/__tests__/storage.test.js`

---

- [ ] **Step 1: Add failing tests**

Add `VALID_BETWEEN_RULE` constant near the top of `src/__tests__/storage.test.js`, after the existing `VALID_RULE` line:

```js
const VALID_BETWEEN_RULE = { id: '2', direction: 'between', tempMin: 10, tempMax: 20, message: 'Cool!', lastTriggeredAt: null }
```

Add these cases inside the existing `describe('readWeatherRules', ...)` block:

```js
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
```

- [ ] **Step 2: Run tests to confirm failures**

```bash
npm test -- src/__tests__/storage.test.js
```

Expected: the `between` acceptance test fails because `isValidRule` rejects `between` direction. Others may fail similarly.

- [ ] **Step 3: Update `isValidRule` in `src/lib/storage.js`**

Find and replace the `isValidRule` function:

```js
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
```

- [ ] **Step 4: Run tests to confirm all pass**

```bash
npm test -- src/__tests__/storage.test.js
```

Expected: all tests pass.

- [ ] **Step 5: Run full suite**

```bash
npm test
```

Expected: all tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/lib/storage.js src/__tests__/storage.test.js
git commit -m "feat: validate between rules in storage"
```

---

## Task 3: Add `formatRuleCondition` to temperature.js

**Files:**
- Modify: `src/lib/temperature.js`
- Modify: `src/__tests__/temperature.test.js`

`formatRuleCondition(rule, unit)` produces a human-readable condition string for any rule type, converting stored Celsius thresholds to the display unit. It lives in `temperature.js` because it is purely a formatting function that depends on `formatTemp`.

---

- [ ] **Step 1: Add failing tests**

Add a new `describe` block at the bottom of `src/__tests__/temperature.test.js`:

```js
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
```

Also update the import line in the test file to include `formatRuleCondition`:

```js
import { celsiusToFahrenheit, fahrenheitToCelsius, formatTemp, formatRuleCondition } from '../lib/temperature'
```

- [ ] **Step 2: Run tests to confirm failure**

```bash
npm test -- src/__tests__/temperature.test.js
```

Expected: new tests fail with "formatRuleCondition is not a function".

- [ ] **Step 3: Add `formatRuleCondition` to `src/lib/temperature.js`**

Append to the end of the file:

```js
export function formatRuleCondition(rule, unit) {
  if (rule.direction === 'above')   return `Temp above ${formatTemp(rule.temp, unit)}`
  if (rule.direction === 'below')   return `Temp below ${formatTemp(rule.temp, unit)}`
  if (rule.direction === 'between') {
    return `Temp between ${formatTemp(rule.tempMin, unit)} and ${formatTemp(rule.tempMax, unit)}`
  }
  return ''
}
```

- [ ] **Step 4: Run tests to confirm all pass**

```bash
npm test -- src/__tests__/temperature.test.js
```

Expected: all 18 tests pass.

- [ ] **Step 5: Run full suite**

```bash
npm test
```

Expected: all tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/lib/temperature.js src/__tests__/temperature.test.js
git commit -m "feat: add formatRuleCondition helper for rule display"
```

---

## Task 4: Update Settings.jsx — between form and rule display

**Files:**
- Modify: `src/pages/Settings.jsx`

This task has no dedicated unit tests (Settings is a React component). Correctness is verified by build passing and manual smoke test.

---

- [ ] **Step 1: Update imports at the top of `src/pages/Settings.jsx`**

Replace:
```js
import { celsiusToFahrenheit, fahrenheitToCelsius } from '../lib/temperature'
```
With:
```js
import { fahrenheitToCelsius, formatRuleCondition } from '../lib/temperature'
```

(`celsiusToFahrenheit` is no longer needed directly — `formatRuleCondition` uses it internally.)

- [ ] **Step 2: Remove `displayRuleTemp` and update `handleAddRule` in `src/pages/Settings.jsx`**

Remove the existing `displayRuleTemp` helper function entirely.

Replace the existing `handleAddRule` function with:

```js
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
```

- [ ] **Step 3: Update form state initial value in `src/pages/Settings.jsx`**

Find:
```js
  const [newRule, setNewRule] = useState({ direction: 'above', temp: '', message: '' })
```
Replace with:
```js
  const [newRule, setNewRule] = useState({ direction: 'above', temp: '', tempMin: '', tempMax: '', message: '' })
```

- [ ] **Step 4: Update the rule list display in `src/pages/Settings.jsx`**

Find the rule condition line inside the `rules.map(...)` block:
```jsx
                <div className="rule-condition">
                  Temp {r.direction} {displayRuleTemp(r.temp)}
                </div>
```
Replace with:
```jsx
                <div className="rule-condition">
                  {formatRuleCondition(r, settings.unit)}
                </div>
```

- [ ] **Step 5: Replace the add rule form inputs in `src/pages/Settings.jsx`**

Find the entire `<form className="form-section" ...>` element and replace it:

```jsx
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
```

- [ ] **Step 6: Add CSS for new between labels in `src/pages/Settings.css`**

Append to the end of `src/pages/Settings.css`:

```css
.between-label {
  font-size: 13px;
  color: #4a5568;
  margin: 0 4px;
  white-space: nowrap;
}

.between-and {
  font-size: 13px;
  color: #718096;
  margin: 0 4px;
  white-space: nowrap;
}
```

- [ ] **Step 7: Verify build**

```bash
npm run build
```

Expected: build completes with no errors.

- [ ] **Step 8: Run full test suite**

```bash
npm test
```

Expected: all tests pass.

- [ ] **Step 9: Commit**

```bash
git add src/pages/Settings.jsx src/pages/Settings.css
git commit -m "feat: add between rule type to Settings UI with Min/Max inputs"
```

---

## Manual smoke test (after all tasks)

1. `npm run dev` → open `http://localhost:5173`
2. Go to Settings → Weather Rules
3. Add a **below** rule: below 10°C, message "Heavy jacket"
4. Add a **between** rule: Min 10°C, Max 20°C, message "Wear a coat"
5. Add an **above** rule: above 20°C, message "Light clothing"
6. Verify all three display correctly in the rule list
7. Switch unit to °F — verify all three rules convert and display as rounded °F values
8. Switch back to °C — verify clean rounded °C values (no floats like `-1.111...°C`)
9. Try adding a between rule with Min ≥ Max — verify "Min must be less than Max" error
10. Go to Dashboard — verify smart message shows for the band that matches current temperature
