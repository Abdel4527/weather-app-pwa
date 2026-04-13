import { useState, useCallback, useEffect, useRef } from 'react'
import { readTasks, writeTasks } from '../lib/storage'
import { useToast } from '../context/ToastContext'
import { fireNotification } from '../lib/notifications'

export function useTasks() {
  const [tasks, setTasks] = useState(() => readTasks())
  const tasksRef = useRef(tasks)
  const { addToast } = useToast()
  const timersRef = useRef({})
  const hasMountedRef = useRef(false)

  // Always clears any existing timer for the task first, then conditionally sets a new one.
  // Safe to call multiple times — idempotent, no duplicate timers.
  function scheduleReminder(task) {
    clearTimeout(timersRef.current[task.id])
    delete timersRef.current[task.id]
    if (!task.dueDate || task.completed) return
    const msUntilDue = new Date(task.dueDate).getTime() - Date.now()
    if (msUntilDue <= 0) return
    timersRef.current[task.id] = setTimeout(() => {
      fireNotification('Reminder', task.text)
      addToast(`Reminder: ${task.text}`, 'info')
    }, msUntilDue)
  }

  const addTask = useCallback((text, dueDate = null) => {
    const task = {
      id: crypto.randomUUID(),
      text,
      completed: false,
      dueDate,
      createdAt: new Date().toISOString(),
    }
    const next = [...tasksRef.current, task]
    tasksRef.current = next
    setTasks(next)
    writeTasks(next, () => addToast('Failed to save tasks'))
    scheduleReminder(task)
  }, [addToast])

  const updateTask = useCallback((id, patch) => {
    const next = tasksRef.current.map(t => t.id === id ? { ...t, ...patch } : t)
    tasksRef.current = next
    setTasks(next)
    writeTasks(next, () => addToast('Failed to save tasks'))
    const updated = next.find(t => t.id === id)
    if (updated) scheduleReminder(updated)
  }, [addToast])

  const deleteTask = useCallback((id) => {
    clearTimeout(timersRef.current[id])
    delete timersRef.current[id]
    const next = tasksRef.current.filter(t => t.id !== id)
    tasksRef.current = next
    setTasks(next)
    writeTasks(next, () => addToast('Failed to save tasks'))
  }, [addToast])

  // On mount: schedule future reminders and surface any overdue tasks.
  // Timer scheduling runs on every mount so timers are restored after
  // React Strict Mode's simulated unmount/remount cycle.
  // The overdue toast is guarded by hasMountedRef to prevent Strict Mode
  // from firing it twice and showing duplicate toasts in development.
  useEffect(() => {
    tasks.forEach(scheduleReminder)

    if (!hasMountedRef.current) {
      hasMountedRef.current = true
      const now = Date.now()
      const overdue = tasks.filter(
        t => !t.completed && t.dueDate && new Date(t.dueDate).getTime() <= now
      )
      if (overdue.length === 1) {
        addToast(`Overdue: ${overdue[0].text}`, 'info')
      } else if (overdue.length > 1) {
        addToast(`${overdue.length} overdue tasks`, 'info')
      }
    }

    return () => {
      Object.values(timersRef.current).forEach(clearTimeout)
    }
  }, []) // run once on mount only

  return { tasks, addTask, updateTask, deleteTask }
}
