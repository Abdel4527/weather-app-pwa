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
