import { useState, useCallback, useRef } from 'react'
import { readWeatherRules, writeWeatherRules } from '../lib/storage'
import { useToast } from '../context/ToastContext'

export function useWeatherRules() {
  const [rules, setRules] = useState(() => readWeatherRules())
  const rulesRef = useRef(rules)
  const { addToast } = useToast()

  const addRule = useCallback((rule) => {
    const next = [...rulesRef.current, { ...rule, id: crypto.randomUUID(), lastTriggeredAt: null }]
    rulesRef.current = next
    setRules(next)
    writeWeatherRules(next, () => addToast('Failed to save rule'))
  }, [addToast])

  const deleteRule = useCallback((id) => {
    const next = rulesRef.current.filter(r => r.id !== id)
    rulesRef.current = next
    setRules(next)
    writeWeatherRules(next, () => addToast('Failed to save rules'))
  }, [addToast])

  const updateLastTriggered = useCallback((id) => {
    const next = rulesRef.current.map(r => r.id === id ? { ...r, lastTriggeredAt: new Date().toISOString() } : r)
    rulesRef.current = next
    setRules(next)
    writeWeatherRules(next, () => {})
  }, [])

  return { rules, addRule, deleteRule, updateLastTriggered }
}
