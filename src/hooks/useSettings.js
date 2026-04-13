import { useState, useCallback, useRef } from 'react'
import { readSettings, writeSettings } from '../lib/storage'
import { useToast } from '../context/ToastContext'

export function useSettings() {
  const [settings, setSettings] = useState(() => readSettings())
  const settingsRef = useRef(settings)
  const { addToast } = useToast()

  const updateSettings = useCallback((patch) => {
    const next = { ...settingsRef.current, ...patch }
    settingsRef.current = next
    setSettings(next)
    writeSettings(next, () => addToast('Failed to save settings'))
  }, [addToast])

  return { settings, updateSettings }
}
