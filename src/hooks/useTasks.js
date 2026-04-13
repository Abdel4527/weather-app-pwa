import { useState, useCallback, useEffect, useRef } from 'react'
import { readTasks, writeTasks } from '../lib/storage'
import { useToast } from '../context/ToastContext'
import { fireNotification } from '../lib/notifications'

export function useTasks() {
  const [tasks, setTasks] = useState(() => readTasks())
  const { addToast } = useToast()
  const timersRef = useRef({})

  function persist(next) {
    writeTasks(next, () => addToast('Failed to save tasks'))
  }

  const addTask = useCallback((text, dueDate = null) => {
    const task = {
      id: crypto.randomUUID(),
      text,
      completed: false,
      dueDate,
      createdAt: new Date().toISOString(),
    }
    setTasks(prev => {
      const next = [...prev, task]
      persist(next)
      return next
    })
  }, [])

  const updateTask = useCallback((id, patch) => {
    setTasks(prev => {
      const next = prev.map(t => t.id === id ? { ...t, ...patch } : t)
      persist(next)
      return next
    })
  }, [])

  const deleteTask = useCallback((id) => {
    clearTimeout(timersRef.current[id])
    setTasks(prev => {
      const next = prev.filter(t => t.id !== id)
      persist(next)
      return next
    })
  }, [])

  function scheduleReminder(task) {
    if (!task.dueDate || task.completed) return
    const msUntilDue = new Date(task.dueDate).getTime() - Date.now()
    if (msUntilDue <= 0) return
    clearTimeout(timersRef.current[task.id])
    timersRef.current[task.id] = setTimeout(() => {
      fireNotification('Reminder', task.text)
    }, msUntilDue)
  }

  // On mount: handle missed reminders and schedule future ones
  useEffect(() => {
    const now = Date.now()
    const overdue = tasks.filter(t => !t.completed && t.dueDate && new Date(t.dueDate).getTime() <= now)

    if (overdue.length === 1) {
      addToast(`Overdue: ${overdue[0].text}`, 'info')
    } else if (overdue.length > 1) {
      addToast(`${overdue.length} overdue tasks`, 'info')
    }

    tasks.forEach(scheduleReminder)

    return () => {
      Object.values(timersRef.current).forEach(clearTimeout)
    }
  }, []) // run once on mount only

  return { tasks, addTask, updateTask, deleteTask }
}
