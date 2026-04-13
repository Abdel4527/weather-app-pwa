import { describe, it, expect, vi, beforeEach } from 'vitest'
import { requestPermission, fireNotification, isSupported } from '../lib/notifications'

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('isSupported', () => {
  it('returns true when Notification is in global scope', () => {
    global.Notification = class { static permission = 'default' }
    expect(isSupported()).toBe(true)
  })

  it('returns false when Notification is undefined', () => {
    const orig = global.Notification
    delete global.Notification
    try {
      expect(isSupported()).toBe(false)
    } finally {
      global.Notification = orig
    }
  })
})

describe('requestPermission', () => {
  it('returns the permission result from Notification.requestPermission', async () => {
    global.Notification = {
      permission: 'default',
      requestPermission: vi.fn().mockResolvedValue('granted'),
    }
    expect(await requestPermission()).toBe('granted')
  })

  it('returns current permission without requesting when already granted', async () => {
    const requestSpy = vi.fn()
    global.Notification = { permission: 'granted', requestPermission: requestSpy }
    expect(await requestPermission()).toBe('granted')
    expect(requestSpy).not.toHaveBeenCalled()
  })

  it('returns "denied" without requesting when already denied', async () => {
    const requestSpy = vi.fn()
    global.Notification = { permission: 'denied', requestPermission: requestSpy }
    expect(await requestPermission()).toBe('denied')
    expect(requestSpy).not.toHaveBeenCalled()
  })

  it('returns "denied" when Notification is not supported', async () => {
    const orig = global.Notification
    delete global.Notification
    try {
      expect(await requestPermission()).toBe('denied')
    } finally {
      global.Notification = orig
    }
  })
})

describe('fireNotification', () => {
  it('creates a Notification with correct title and body', () => {
    const NotifSpy = vi.fn()
    global.Notification = Object.assign(NotifSpy, { permission: 'granted' })
    fireNotification('Test Title', 'Test body')
    expect(NotifSpy).toHaveBeenCalledWith('Test Title', { body: 'Test body', icon: '/icon-192.png' })
  })

  it('does nothing when permission is not granted', () => {
    const NotifSpy = vi.fn()
    global.Notification = Object.assign(NotifSpy, { permission: 'denied' })
    fireNotification('Title', 'Body')
    expect(NotifSpy).not.toHaveBeenCalled()
  })
})
