# Personal Smart Assistant PWA

## Overview
A mobile-first Progressive Web App (PWA) designed for personal use on Android.  
The app provides:

- Personalized weather-based alerts (e.g., “No jacket needed”)
- To-do list and reminder system
- Notification-based interactions
- Offline support with graceful fallback behavior

Built with a modern frontend stack and no backend for simplicity.

---

## 1. Architecture

### Tech Stack
- React + Vite (fast development + clean structure)
- Open-Meteo API (free weather data, no API key)
- Geolocation API (device GPS access)
- localStorage (persistent storage)
- Web Notifications API (in-app notifications)
- Vercel (free hosting)

### App Routing
- `/` → Dashboard
- `/tasks` → Tasks Screen
- `/settings` → Settings Screen

### Key Notes
- Weather updates on app load and every 60 minutes while active
- No true background processing (frontend-only limitation)
- Notifications only guaranteed while app is open
- Backend support is a possible future upgrade

---

## 2. Screens

### Dashboard (/)
- Current temperature + weather icon
- Smart message (based on rules)
- “Last updated” timestamp
- Today’s tasks (quick checklist)
- Bottom navigation bar

---

### Tasks (/tasks)
- Full task list
- Add / edit / delete tasks
- Reminder support (date + time)
- Filters:
  - All
  - Today
  - Completed
- Overdue highlighting
- Completed tasks collapsible

---

### Settings (/settings)
- Weather rules:
  - Direction (above / below)
  - Temperature
  - Custom message
- Notifications:
  - Enable / disable
  - Permission status (Granted / Denied / Not asked)
- Location:
  - GPS mode
  - Manual city fallback
  - Re-detect button

---

## 3. Data Flow

### Storage (localStorage keys)
- `tasks`
- `weatherRules`
- `settings`
- `weatherCache`

---

### Weather Flow
- On app load:
  - Get location (GPS or manual)
  - Fetch weather from Open-Meteo
  - Store result in `weatherCache`
  - Render UI + evaluate rules

- While app is active:
  - Refresh every 60 minutes
  - Update timestamp
  - Re-check rules

---

### Weather Rules
Each rule:
```js
{
  id,
  direction: "above" | "below",
  temp: number,
  message: string,
  lastTriggeredAt
}