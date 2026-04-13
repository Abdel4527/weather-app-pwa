import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timerIds = useRef([])

  const addToast = useCallback((message, type = 'error') => {
    const id = crypto.randomUUID()
    setToasts(prev => [...prev, { id, message, type }])
    const timerId = setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id))
      timerIds.current = timerIds.current.filter(tid => tid !== timerId)
    }, 4000)
    timerIds.current = [...timerIds.current, timerId]
  }, [])

  useEffect(() => {
    return () => {
      timerIds.current.forEach(clearTimeout)
    }
  }, [])

  return (
    <ToastContext.Provider value={{ toasts, addToast }}>
      {children}
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}
