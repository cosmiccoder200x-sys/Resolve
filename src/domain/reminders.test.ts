import { describe, expect, it } from 'vitest'
import { isReminderDue, reminderInterval } from './reminders'

describe('reminder eligibility', () => {
  it('honors supported reminder settings and falls back to seven days', () => {
    for (const value of [3, 7, 14, 30]) expect(reminderInterval(String(value))).toBe(value)
    for (const value of [null, '', 'NaN', '-1', '0', '8']) expect(reminderInterval(value)).toBe(7)
  })
  it('uses calendar days at the interval boundary', () => {
    expect(isReminderDue('2026-03-07', '2026-03-13', 7)).toBe(false)
    expect(isReminderDue('2026-03-07', '2026-03-14', 7)).toBe(true)
    expect(isReminderDue('2026-10-31', '2026-11-07', 7)).toBe(true)
    expect(isReminderDue('2026-11-08', '2026-11-07', 7)).toBe(false)
    expect(isReminderDue(undefined, '2026-11-07', 7)).toBe(true)
  })
})
