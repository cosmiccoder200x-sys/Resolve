import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from './database'
import { checkReminder } from './reminders'
import { repository } from './repository'
import { addCalendarDays, localDateString } from '../domain/dates'

const notifications = vi.fn()
class TestNotification {
  static permission: NotificationPermission = 'granted'
  constructor(title: string) { notifications(title) }
}

beforeEach(async () => {
  localStorage.clear()
  notifications.mockClear()
  TestNotification.permission = 'granted'
  vi.stubGlobal('Notification', TestNotification)
  await db.open()
})
afterEach(async () => {
  vi.unstubAllGlobals()
  localStorage.clear()
  await db.delete()
})

describe('scheduled reminders', () => {
  it('deduplicates competing checks and preserves the daily claim', async () => {
    const results = await Promise.all([checkReminder(), checkReminder(), checkReminder()])
    expect(results.filter(Boolean)).toHaveLength(1)
    expect(notifications).toHaveBeenCalledTimes(1)
    expect(await checkReminder()).toBe(false)
    expect(await db.reviews.count()).toBe(0)
  })
  it('respects permission, enabled status and configured interval', async () => {
    TestNotification.permission = 'denied'
    expect(await checkReminder()).toBe(false)
    TestNotification.permission = 'granted'
    localStorage.setItem('resolve-reminder-enabled', 'false')
    expect(await checkReminder()).toBe(false)
    localStorage.setItem('resolve-reminder-enabled', 'true')
    await repository.saveReview({ date: addCalendarDays(localDateString(), -3), rating: 3, reflection: '', nextStep: '' })
    localStorage.setItem('resolve-reminder-days', '7')
    expect(await checkReminder()).toBe(false)
    localStorage.setItem('resolve-reminder-days', '3')
    expect(await checkReminder()).toBe(true)
    expect(notifications).toHaveBeenCalledTimes(1)
  })
  it('does not claim a reminder when notifications are unavailable', async () => {
    vi.stubGlobal('Notification', undefined)
    expect(await checkReminder()).toBe(false)
    expect(localStorage.getItem(`resolve-glop-reminder-${localDateString()}`)).toBeNull()
  })
  it('releases a failed notification claim so a later attempt can succeed', async () => {
    notifications.mockImplementationOnce(() => { throw new Error('Notification unavailable') })
    expect(await checkReminder()).toBe(false)
    expect(localStorage.getItem(`resolve-glop-reminder-${localDateString()}`)).toBeNull()
    expect(await checkReminder()).toBe(true)
    expect(notifications).toHaveBeenCalledTimes(2)
  })
  it('honors a claim made by an earlier app version', async () => {
    localStorage.setItem(`resolve-glop-reminder-${localDateString()}`, 'shown')
    expect(await checkReminder()).toBe(false)
    expect(notifications).not.toHaveBeenCalled()
  })
})
