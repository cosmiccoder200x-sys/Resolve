import { useEffect } from 'react'
import { checkReminder, REMINDER_SETTINGS_EVENT } from '../data/reminders'
import { useLocalToday } from './useLocalToday'

/** Evaluate reminders only while Resolve is running. */
export function useReminder() {
  const today = useLocalToday()
  useEffect(() => {
    const evaluate = () => { void checkReminder().catch(() => { /* Storage may be unavailable. */ }) }
    const onVisibility = () => { if (document.visibilityState === 'visible') evaluate() }
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === 'resolve-reminder-enabled' || event.key === 'resolve-reminder-days') evaluate()
    }
    evaluate()
    window.addEventListener('focus', evaluate)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('storage', onStorage)
    window.addEventListener(REMINDER_SETTINGS_EVENT, evaluate)
    return () => {
      window.removeEventListener('focus', evaluate)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('storage', onStorage)
      window.removeEventListener(REMINDER_SETTINGS_EVENT, evaluate)
    }
  }, [today])
}
