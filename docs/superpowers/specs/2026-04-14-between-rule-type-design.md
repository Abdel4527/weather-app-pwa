# Between Rule Type — Design Spec

**Date:** 2026-04-14  
**Status:** Approved (clarifications 2026-04-14)

---

## Overview

Extend the weather rule system to support a `between` rule type alongside the existing `above` and `below` types. This allows users to define temperature bands with clean, non-overlapping coverage.

---

## Boundary semantics

All three rule types use half-open intervals on the right to avoid overlap at shared edges:

| Type            | Condition               | Example                            |
|-----------------|-------------------------|------------------------------------|
| below X         | `temp < X`              | below 10°C → temp < 10             |
| between X and Y | `temp >= X && temp < Y` | between 10 and 20°C → 10 ≤ temp < 20 |
| above Y         | `temp >= Y`             | above 20°C → temp ≥ 20             |

Adjacent bands like `below 10`, `between 10 and 20`, `above 20` cover all temperatures with no overlap and no gaps.

---

## Rule precedence and evaluation

Rules are evaluated in **array order** (the order they were added). The **first matching rule** is used for both the smart message banner on the Dashboard and notifications. Subsequent matching rules are not evaluated further in that cycle.

This applies to:
- `evaluateRules` — returns only the first match, not all matches
- The Dashboard smart message — uses the first result from `evaluateRules`
- The notification/toast effect — fires at most one notification and one toast per evaluation cycle, for the first matching rule only

This prevents spam when multiple rules match the current temperature (e.g. overlapping ranges defined by the user).

---

## Internal precision vs. display rounding

Threshold values are stored and compared as precise Celsius floats. Display rounding (via `formatTemp` and `formatRuleCondition`) is applied only at the UI boundary and has no effect on matching logic.

Example: a rule stored as `tempMin: 10.0, tempMax: 15.555...` is matched against the raw `cache.temp` value. The fact that the UI displays `"between 50°F and 60°F"` does not affect what temperatures the rule fires on.

---

## Storage schema

All threshold values are stored internally in Celsius. Unit conversion happens only at the display/input boundary.

**Existing rule shape (above/below) — unchanged:**
```js
{
  id: string,
  direction: 'above' | 'below',
  temp: number,          // Celsius, precise float
  message: string,
  lastTriggeredAt: string | null
}
```

**New rule shape (between):**
```js
{
  id: string,
  direction: 'between',
  tempMin: number,       // Celsius, precise float, inclusive lower bound
  tempMax: number,       // Celsius, precise float, exclusive upper bound
  message: string,
  lastTriggeredAt: string | null
}
```

The `temp` field is absent from `between` rules. The `tempMin`/`tempMax` fields are absent from `above`/`below` rules. No migration of existing saved rules is required.

---

## Data layer changes

### `src/lib/storage.js` — `isValidRule`

Branch validation on `direction`:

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

`between` rules where `tempMin >= tempMax` are silently dropped on read — same pattern used for corrupt tasks and cache.

### `src/lib/rules.js` — `matches` and `evaluateRules`

`matches` is updated for the new boundary semantics and `between` type:

```js
function matches(rule, temp) {
  if (rule.direction === 'above')   return temp >= rule.temp
  if (rule.direction === 'below')   return temp < rule.temp
  if (rule.direction === 'between') return temp >= rule.tempMin && temp < rule.tempMax
  return false
}
```

`evaluateRules` changes from `filter` (all matches) to returning the **first match only**:

```js
export function evaluateRules(temp, rules, now = Date.now()) {
  const match = rules.find(r => matches(r, temp) && isCooledDown(r.lastTriggeredAt, now))
  return match ? [match] : []
}
```

Returning a single-element array (or empty array) preserves the existing call-site interface — callers iterate the result with `forEach` or `[0]?.message`.

---

## Settings UI changes

### Rule condition display

A helper `formatRuleCondition(rule, unit)` produces readable strings for all three types:

| Rule type | Display example (°F)       |
|-----------|----------------------------|
| above     | Temp above 68°F            |
| below     | Temp below 50°F            |
| between   | Temp between 50°F and 68°F |

`above`/`below` use `formatTemp(rule.temp, unit)`. `between` uses `formatTemp(rule.tempMin, unit)` and `formatTemp(rule.tempMax, unit)`. Display values are rounded integers; stored values remain precise floats.

### Add rule form — direction selector

The `<select>` gains a third option: `Between`. Form layout adapts to the selected direction:

**above / below:**
```
[ Above ▼ ]  [ ___°F ]
[ Message ________________________ ]
[ Add Rule ]
```

**between:**
```
[ Between ▼ ]  Min [ ___°F ]  and  Max [ ___°F ]
[ Message ________________________ ]
[ Add Rule ]
```

Inputs are clearly labelled with visible "Min" and "Max" text (not just placeholders). Placeholders show the active unit symbol (°C or °F).

### Form state

```js
{ direction: 'above', temp: '', tempMin: '', tempMax: '', message: '' }
```

Only fields relevant to the active direction are rendered and validated. Unused fields are ignored on submit.

### Validation (UI is primary guard)

**above / below:**
- `temp` is missing or not a number → "Enter a valid temperature"
- `message` is empty → "Enter a message"

**between:**
- `tempMin` is missing or not a number → "Enter a Min temperature"
- `tempMax` is missing or not a number → "Enter a Max temperature"
- `tempMin >= tempMax` (compared in display unit before conversion) → "Min must be less than Max"
- `message` is empty → "Enter a message"

Validation runs on submit. One error is shown at a time (top-down priority). Storage validation (`isValidRule`) is a silent safety net for data integrity, not a user-facing error source.

### Submit logic — between

1. Parse both inputs as floats
2. Run UI validation; abort with error message if any check fails
3. If active unit is Fahrenheit, convert both to Celsius via `fahrenheitToCelsius`
4. Call `addRule({ direction: 'between', tempMin, tempMax, message })`

---

## Dashboard changes

The `firedAlertsRef` dedup guard and notification effect already iterate the result of `evaluateRules`. Since `evaluateRules` now returns at most one rule, only one toast and one native notification can fire per evaluation cycle. No Dashboard code changes are required.

The smart message banner uses `evaluateRules(cache.temp, rules)[0]?.message` — also unchanged.

---

## Test changes

### `src/__tests__/rules.test.js`

New cases for `between`:
- matches temp at exactly `tempMin` (inclusive)
- does not match temp at exactly `tempMax` (exclusive)
- matches temp strictly inside the range
- does not match temp below `tempMin`
- does not match temp above `tempMax`

Updated cases for revised `above`/`below` semantics:
- `above` matches temp at exactly the threshold (inclusive, previously exclusive)
- `below` does not match temp at exactly the threshold (unchanged)

New cases for `evaluateRules` first-match-only behavior:
- returns only the first matching rule when multiple rules match
- still applies cooldown filter before returning first match

### `src/__tests__/storage.test.js`

New cases:
- `readWeatherRules` accepts a valid `between` rule
- `readWeatherRules` drops a `between` rule where `tempMin >= tempMax`
- `readWeatherRules` drops a `between` rule where `tempMin === tempMax`
- `readWeatherRules` keeps valid `above`/`below` rules alongside new `between` rules

---

## What does not change

- `useWeatherRules` — `addRule` passes any shape through to storage unchanged
- `useWeather`, `useTasks`, `useSettings` — untouched
- `firedAlertsRef` dedup logic — untouched (already limits to one notification per rule per fetch)
- Cooldown logic — untouched
- `src/lib/temperature.js` — untouched
