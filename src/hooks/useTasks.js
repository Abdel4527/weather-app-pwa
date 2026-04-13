import { useState, useCallback, useEffect, useRef } from 'react'
import { readTasks, writeTasks } from '../lib/storage'
import { useToast } from '../context/ToastContext'
import { fireNotification } from '../lib/notifications'

export function useTasks() {
  const [tasks, setTasks] = useState(() => readTasks())
  const tasksRef = useRef(tasks)
  const { addToast } = useToast()
  const timersRef = useRef({})

  function scheduleReminder(task) {
    if (!task.dueDate || task.completed) return
    const msUntilDue = new Date(task.dueDate).getTime() - Date.now()
    if (msUntilDue <= 0) return
    clearTimeout(timersRef.current[task.id])
    timersRef.current[task.id] = setTimeout(() => {
      fireNotification('Reminder', task.text)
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
    if (updated) {
      clearTimeout(timersRef.current[id])
      scheduleReminder(updated)
    }
  }, [addToast])

  const deleteTask = useCallback((id) => {
    clearTimeout(timersRef.current[id])
    const next = tasksRef.current.filter(t => t.id !== id)
    tasksRef.current = next
    setTasks(next)
    writeTasks(next, () => addToast('Failed to save tasks'))
  }, [addToast])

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
