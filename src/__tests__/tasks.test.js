import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import React, { StrictMode } from 'react'
import { ToastProvider, useToast } from '../context/ToastContext'
import { useTasks } from '../hooks/useTasks'
import * as storage from '../lib/storage'
import * as notifications from '../lib/notifications'

// Wrapper providing ToastProvider context
function wrapper({ children }) {
  return React.createElement(ToastProvider, null, children)
}

// Combined hook that exposes both toasts and useTasks so we can inspect both
function useTasksWithToasts() {
  const { toasts } = useToast()
  const tasks = useTasks()
  return { ...tasks, toasts }
}

beforeEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

afterEach(() => {
  vi.useRealTimers()
})

// ---------------------------------------------------------------------------
// addTask
// ---------------------------------------------------------------------------
describe('useTasks – addTask', () => {
  it('saves task to storage and returns it in tasks', () => {
    const writeSpy = vi.spyOn(storage, 'writeTasks')
    const { result } = renderHook(() => useTasks(), { wrapper })

    act(() => {
      result.current.addTask('Buy milk')
    })

    expect(result.current.tasks).toHaveLength(1)
    expect(result.current.tasks[0].text).toBe('Buy milk')
    expect(result.current.tasks[0].completed).toBe(false)
    expect(writeSpy).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ text: 'Buy milk' })]),
      expect.any(Function)
    )
  })
})

// ---------------------------------------------------------------------------
// deleteTask
// ---------------------------------------------------------------------------
describe('useTasks – deleteTask', () => {
  it('removes task from storage', () => {
    const writeSpy = vi.spyOn(storage, 'writeTasks')
    const { result } = renderHook(() => useTasks(), { wrapper })

    act(() => {
      result.current.addTask('To be deleted')
    })

    const id = result.current.tasks[0].id
    writeSpy.mockClear()

    act(() => {
      result.current.deleteTask(id)
    })

    expect(result.current.tasks).toHaveLength(0)
    expect(writeSpy).toHaveBeenCalledWith([], expect.any(Function))
  })
})

// ---------------------------------------------------------------------------
// updateTask
// ---------------------------------------------------------------------------
describe('useTasks – updateTask', () => {
  it('patches task in storage', () => {
    const writeSpy = vi.spyOn(storage, 'writeTasks')
    const { result } = renderHook(() => useTasks(), { wrapper })

    act(() => {
      result.current.addTask('Original text')
    })

    const id = result.current.tasks[0].id
    writeSpy.mockClear()

    act(() => {
      result.current.updateTask(id, { completed: true })
    })

    expect(result.current.tasks[0].completed).toBe(true)
    expect(writeSpy).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ id, completed: true })]),
      expect.any(Function)
    )
  })
})

// ---------------------------------------------------------------------------
// Overdue toasts on mount
// ---------------------------------------------------------------------------
describe('useTasks – overdue toast on mount', () => {
  it('shows "Overdue: {text}" toast for 1 overdue task', () => {
    const pastDate = new Date(Date.now() - 60_000).toISOString()
    localStorage.setItem('tasks', JSON.stringify([
      { id: '1', text: 'Fix bug', completed: false, dueDate: pastDate, createdAt: pastDate },
    ]))

    const { result } = renderHook(() => useTasksWithToasts(), { wrapper })

    expect(result.current.toasts.some(t => t.message === 'Overdue: Fix bug')).toBe(true)
  })

  it('shows "{n} overdue tasks" toast for multiple overdue tasks', () => {
    const pastDate = new Date(Date.now() - 60_000).toISOString()
    localStorage.setItem('tasks', JSON.stringify([
      { id: '1', text: 'Task A', completed: false, dueDate: pastDate, createdAt: pastDate },
      { id: '2', text: 'Task B', completed: false, dueDate: pastDate, createdAt: pastDate },
    ]))

    const { result } = renderHook(() => useTasksWithToasts(), { wrapper })

    expect(result.current.toasts.some(t => t.message === '2 overdue tasks')).toBe(true)
  })

  it('does not toast for completed overdue tasks', () => {
    const pastDate = new Date(Date.now() - 60_000).toISOString()
    localStorage.setItem('tasks', JSON.stringify([
      { id: '1', text: 'Done task', completed: true, dueDate: pastDate, createdAt: pastDate },
    ]))

    const { result } = renderHook(() => useTasksWithToasts(), { wrapper })

    expect(result.current.toasts).toHaveLength(0)
  })
})

// ---------------------------------------------------------------------------
// Reminder scheduling
// ---------------------------------------------------------------------------
describe('useTasks – reminder scheduling', () => {
  it('on mount: schedules timer for future-dated tasks', () => {
    vi.useFakeTimers()
    const fireSpy = vi.spyOn(notifications, 'fireNotification').mockImplementation(() => {})
    global.Notification = Object.assign(vi.fn(), { permission: 'granted' })

    const futureDate = new Date(Date.now() + 10_000).toISOString()
    localStorage.setItem('tasks', JSON.stringify([
      { id: '1', text: 'Future task', completed: false, dueDate: futureDate, createdAt: new Date().toISOString() },
    ]))

    const { result } = renderHook(() => useTasksWithToasts(), { wrapper })

    expect(fireSpy).not.toHaveBeenCalled()

    act(() => { vi.advanceTimersByTime(11_000) })

    // Both native notification and in-app toast must fire
    expect(fireSpy).toHaveBeenCalledWith('Reminder', 'Future task')
    expect(result.current.toasts.some(t => t.message === 'Reminder: Future task')).toBe(true)
  })

  it('addTask with a future dueDate shows in-app toast when timer fires', () => {
    vi.useFakeTimers()
    vi.spyOn(notifications, 'fireNotification').mockImplementation(() => {})
    global.Notification = Object.assign(vi.fn(), { permission: 'granted' })

    const { result } = renderHook(() => useTasksWithToasts(), { wrapper })

    const futureDate = new Date(Date.now() + 5_000).toISOString()

    act(() => { result.current.addTask('Scheduled task', futureDate) })

    // Before due: no toast yet
    expect(result.current.toasts.some(t => t.message === 'Reminder: Scheduled task')).toBe(false)

    act(() => { vi.advanceTimersByTime(6_000) })

    // After due: in-app toast appears
    expect(result.current.toasts.some(t => t.message === 'Reminder: Scheduled task')).toBe(true)
  })

  it('shows in-app reminder toast even when notification permission is not granted', () => {
    vi.useFakeTimers()
    // Notification not granted — fireNotification will silently no-op
    global.Notification = Object.assign(vi.fn(), { permission: 'default' })

    const { result } = renderHook(() => useTasksWithToasts(), { wrapper })

    const futureDate = new Date(Date.now() + 3_000).toISOString()
    act(() => { result.current.addTask('No-permission task', futureDate) })

    act(() => { vi.advanceTimersByTime(4_000) })

    // Toast must still appear regardless of notification permission
    expect(result.current.toasts.some(t => t.message === 'Reminder: No-permission task')).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// Write error
// ---------------------------------------------------------------------------
describe('useTasks – write error', () => {
  it('calls error toast when writeTasks fails', () => {
    vi.spyOn(storage, 'writeTasks').mockImplementation((_data, onError) => {
      if (onError) onError(new Error('QuotaExceeded'))
    })

    const { result } = renderHook(() => useTasksWithToasts(), { wrapper })

    act(() => {
      result.current.addTask('Will fail')
    })

    expect(result.current.toasts.some(t => t.message === 'Failed to save tasks')).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// Timer cleanup on unmount
// ---------------------------------------------------------------------------
describe('useTasks – timer cleanup on unmount', () => {
  it('does not fire reminder after unmount', () => {
    vi.useFakeTimers()
    const fireSpy = vi.spyOn(notifications, 'fireNotification').mockImplementation(() => {})
    global.Notification = Object.assign(vi.fn(), { permission: 'granted' })

    const futureDate = new Date(Date.now() + 5_000).toISOString()
    localStorage.setItem('tasks', JSON.stringify([
      { id: '1', text: 'Unmount task', completed: false, dueDate: futureDate, createdAt: new Date().toISOString() },
    ]))

    const { unmount } = renderHook(() => useTasks(), { wrapper })

    // Unmount before the timer fires
    act(() => { unmount() })

    // Advance past due date — notification must NOT fire
    act(() => { vi.advanceTimersByTime(10_000) })

    expect(fireSpy).not.toHaveBeenCalled()
  })
})

// ---------------------------------------------------------------------------
// No duplicate timers when editing tasks
// ---------------------------------------------------------------------------
describe('useTasks – no duplicate timers on edit', () => {
  it('fires notification exactly once after multiple text edits', () => {
    vi.useFakeTimers()
    const fireSpy = vi.spyOn(notifications, 'fireNotification').mockImplementation(() => {})
    global.Notification = Object.assign(vi.fn(), { permission: 'granted' })

    const futureDate = new Date(Date.now() + 10_000).toISOString()
    const { result } = renderHook(() => useTasks(), { wrapper })

    act(() => { result.current.addTask('Original text', futureDate) })
    const id = result.current.tasks[0].id

    // Edit text multiple times — each updateTask replaces the timer, never duplicates it
    act(() => { result.current.updateTask(id, { text: 'Edit one' }) })
    act(() => { result.current.updateTask(id, { text: 'Edit two' }) })
    act(() => { result.current.updateTask(id, { text: 'Final text' }) })

    act(() => { vi.advanceTimersByTime(15_000) })

    // Must fire exactly once with the final text
    expect(fireSpy).toHaveBeenCalledTimes(1)
    expect(fireSpy).toHaveBeenCalledWith('Reminder', 'Final text')
  })

  it('cancels timer when task is marked complete', () => {
    vi.useFakeTimers()
    const fireSpy = vi.spyOn(notifications, 'fireNotification').mockImplementation(() => {})
    global.Notification = Object.assign(vi.fn(), { permission: 'granted' })

    const futureDate = new Date(Date.now() + 5_000).toISOString()
    const { result } = renderHook(() => useTasks(), { wrapper })

    act(() => { result.current.addTask('Complete me', futureDate) })
    const id = result.current.tasks[0].id

    act(() => { result.current.updateTask(id, { completed: true }) })

    act(() => { vi.advanceTimersByTime(10_000) })

    expect(fireSpy).not.toHaveBeenCalled()
  })
})

// ---------------------------------------------------------------------------
// Strict Mode — overdue toast fires only once
// ---------------------------------------------------------------------------
describe('useTasks – overdue toast not duplicated in Strict Mode', () => {
  it('shows exactly one overdue toast even under React Strict Mode', () => {
    const pastDate = new Date(Date.now() - 60_000).toISOString()
    localStorage.setItem('tasks', JSON.stringify([
      { id: '1', text: 'Strict mode task', completed: false, dueDate: pastDate, createdAt: pastDate },
    ]))

    // Wrap with StrictMode to simulate production entry point (main.jsx uses StrictMode)
    function strictWrapper({ children }) {
      return React.createElement(StrictMode, null,
        React.createElement(ToastProvider, null, children)
      )
    }

    const { result } = renderHook(() => useTasksWithToasts(), { wrapper: strictWrapper })

    const overdueToasts = result.current.toasts.filter(t => t.message === 'Overdue: Strict mode task')
    expect(overdueToasts).toHaveLength(1)
  })
})
