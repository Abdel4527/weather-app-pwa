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
