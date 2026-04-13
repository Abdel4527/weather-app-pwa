import { useState, useCallback } from 'react'
import { readSettings, writeSettings } from '../lib/storage'
import { useToast } from '../context/ToastContext'

export function useSettings() {
  const [settings, setSettings] = useState(() => readSettings())
  const { addToast } = useToast()

  const updateSettings = useCallback((patch) => {
    setSettings(prev => {
      const next = { ...prev, ...patch }
      writeSettings(next, () => addToast('Failed to save settings'))
      return next
    })
  }, [addToast])

  return { settings, updateSettings }
}
