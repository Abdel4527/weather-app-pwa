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
