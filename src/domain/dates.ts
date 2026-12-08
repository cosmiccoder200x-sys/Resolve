import { addDays, differenceInCalendarDays, format, isAfter, isValid, parseISO, startOfDay } from 'date-fns'

export function localDateString(date = new Date()): string {
  return format(date, 'yyyy-MM-dd')
}

export function isValidDateString(value: string): boolean {
  const parsed = parseISO(value)
  return isValid(parsed) && format(parsed, 'yyyy-MM-dd') === value
}

export function isFutureDate(value: string, today = localDateString()): boolean {
  return isValidDateString(value) && isAfter(parseISO(value), startOfDay(parseISO(today)))
}

export function validateResolutionDates(startDate: string, deadline: string): string | undefined {
  if (!isValidDateString(startDate) || !isValidDateString(deadline)) return 'Enter valid start and deadline dates.'
  if (deadline < startDate) return 'Deadline must be on or after the start date.'
  return undefined
}

/** Difference between local calendar dates, not elapsed 24-hour periods. */
export function calendarDaysBetween(start: string, end: string): number {
  return differenceInCalendarDays(parseISO(end), parseISO(start))
}

/** Move by local calendar days while preserving YYYY-MM-DD semantics. */
export function addCalendarDays(date: string, days: number): string {
  return localDateString(addDays(parseISO(date), days))
}
