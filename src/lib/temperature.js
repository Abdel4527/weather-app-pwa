export function celsiusToFahrenheit(c) {
  return c * 9 / 5 + 32
}

export function fahrenheitToCelsius(f) {
  return (f - 32) * 5 / 9
}

export function formatTemp(celsius, unit) {
  if (unit === 'fahrenheit') {
    return `${Math.round(celsiusToFahrenheit(celsius))}°F`
  }
  return `${Math.round(celsius)}°C`
}

export function formatRuleCondition(rule, unit) {
  if (rule.direction === 'above')   return `Temp above ${formatTemp(rule.temp, unit)}`
  if (rule.direction === 'below')   return `Temp below ${formatTemp(rule.temp, unit)}`
  if (rule.direction === 'between') {
    return `Temp between ${formatTemp(rule.tempMin, unit)} and ${formatTemp(rule.tempMax, unit)}`
  }
  return ''
}
