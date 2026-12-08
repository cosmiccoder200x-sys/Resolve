import { describe, expect, it } from 'vitest'
import { addCalendarDays, calendarDaysBetween, localDateString } from './dates'

describe('local calendar arithmetic', () => {
  it('counts days across spring and autumn DST transition dates', () => {
    expect(calendarDaysBetween('2026-03-07', '2026-03-14')).toBe(7)
    expect(calendarDaysBetween('2026-10-31', '2026-11-07')).toBe(7)
    expect(calendarDaysBetween('2026-03-14', '2026-03-07')).toBe(-7)
  })
  it('handles leap days and year boundaries', () => {
    expect(addCalendarDays('2024-03-01', -1)).toBe('2024-02-29')
    expect(addCalendarDays('2026-01-01', -6)).toBe('2025-12-26')
    expect(calendarDaysBetween('2024-02-28', '2024-03-01')).toBe(2)
  })
  it('uses the local date around midnight', () => {
    expect(localDateString(new Date(2026, 11, 8, 0, 1))).toBe('2026-12-08')
    expect(localDateString(new Date(2026, 11, 7, 23, 59))).toBe('2026-12-07')
  })
})
