import { calendarDaysBetween } from './dates'

const intervals = [3, 7, 14, 30] as const

export function reminderInterval(value: string | null): number {
  const days = Number(value)
  return intervals.some(interval => interval === days) ? days : 7
}

export function isReminderDue(lastDate: string | undefined, today: string, interval: number): boolean {
  return !lastDate || calendarDaysBetween(lastDate, today) >= interval
}
