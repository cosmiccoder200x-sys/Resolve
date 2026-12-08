import { localDateString } from '../domain/dates'
import { isReminderDue, reminderInterval } from '../domain/reminders'
import { db } from './database'

export const REMINDER_SETTINGS_EVENT = 'resolve-reminder-settings-changed'

/** At most one scheduled notification attempt per local day, across tabs. */
export async function checkReminder(): Promise<boolean> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false

  // IndexedDB serializes overlapping readwrite transactions, including between
  // tabs. Read the existing reviews store to acquire that lock, without adding
  // a store or modifying any user records. Keep the localStorage claim and
  // notification attempt synchronous while holding it.
  return db.transaction('rw', db.reviews, async () => {
    const latest = await db.reviews.orderBy('date').last()
    const today = localDateString()
    const key = `resolve-glop-reminder-${today}`
    if (Notification.permission !== 'granted' ||
        localStorage.getItem('resolve-reminder-enabled') === 'false' ||
        !isReminderDue(latest?.date, today, reminderInterval(localStorage.getItem('resolve-reminder-days'))) ||
        localStorage.getItem(key)) return false

    // Fail closed if storage is unavailable; never notify without a claim.
    localStorage.setItem(key, 'shown')
    try {
      new Notification('Glop has a quick check-in for you', {
        body: 'How are your resolutions going? A small reflection can help you reset.',
        icon: `${import.meta.env.BASE_URL}mascot/glop-pixel.png`,
      })
      return true
    } catch {
      // A failed constructor did not deliver a notification. Allow a retry.
      localStorage.removeItem(key)
      return false
    }
  })
}
