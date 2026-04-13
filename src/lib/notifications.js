export function isSupported() {
  return typeof Notification !== 'undefined'
}

export async function requestPermission() {
  if (!isSupported()) return 'denied'
  if (Notification.permission !== 'default') return Notification.permission
  return Notification.requestPermission()
}

export function fireNotification(title, body) {
  if (!isSupported()) return
  if (Notification.permission !== 'granted') return
  new Notification(title, { body, icon: '/icon-192.png' })
}
