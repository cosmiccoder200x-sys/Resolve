import { addDays, differenceInCalendarDays, parseISO } from 'date-fns'
import { isValidDateString, localDateString } from './dates'
import { progressPercent, totalProgress } from './progress'
import type { CheckIn, ProgressEntry, Resolution } from './types'

export interface HabitStreakSummary {
  currentStreak: number
  longestStreak: number
  rate7d: number
  rate30d: number
  checked7d: number
  checked30d: number
  lastCheckInDate: string | null
}

export type PaceStatus = 'completed' | 'ahead' | 'on-track' | 'behind' | 'overdue' | 'not-started'

export interface ResolutionPace {
  status: PaceStatus
  total: number
  target: number
  remaining: number
  percentComplete: number
  expectedPercent: number
  deltaPercent: number
  daysTotal: number
  daysElapsed: number
  daysRemaining: number
  requiredDailyRate: number | null
  currentDailyRate: number
  projectedCompletionDate: string | null
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/** Shift a `yyyy-MM-dd` local calendar date by `offsetDays` without UTC drift. */
export function shiftLocalDate(dateStr: string, offsetDays: number): string {
  return localDateString(addDays(parseISO(dateStr), offsetDays))
}

/** Return the last `days` local `yyyy-MM-dd` dates in ascending order ending on `today`. */
export function recentLocalDates(days: number, today = localDateString()): string[] {
  if (days <= 0) return []
  return Array.from({ length: days }, (_, index) => shiftLocalDate(today, index - (days - 1)))
}

/** Calculate current/longest streaks and 7d/30d consistency rates for one habit. */
export function calculateHabitStreaks(
  checkIns: Pick<CheckIn, 'habitId' | 'date'>[],
  habitId: string,
  today = localDateString(),
): HabitStreakSummary {
  const uniqueDates = Array.from(
    new Set(
      checkIns
        .filter((item) => item.habitId === habitId && isValidDateString(item.date) && item.date <= today)
        .map((item) => item.date),
    ),
  ).sort()

  if (uniqueDates.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      rate7d: 0,
      rate30d: 0,
      checked7d: 0,
      checked30d: 0,
      lastCheckInDate: null,
    }
  }

  const dateSet = new Set(uniqueDates)
  const yesterday = shiftLocalDate(today, -1)

  let currentStreak = 0
  let cursor = dateSet.has(today) ? today : dateSet.has(yesterday) ? yesterday : null
  while (cursor && dateSet.has(cursor)) {
    currentStreak += 1
    cursor = shiftLocalDate(cursor, -1)
  }

  let longestStreak = 1
  let run = 1
  for (let i = 1; i < uniqueDates.length; i += 1) {
    const gap = differenceInCalendarDays(parseISO(uniqueDates[i]), parseISO(uniqueDates[i - 1]))
    run = gap === 1 ? run + 1 : 1
    if (run > longestStreak) longestStreak = run
  }

  const start7d = shiftLocalDate(today, -6)
  const start30d = shiftLocalDate(today, -29)
  let checked7d = 0
  let checked30d = 0
  for (const date of uniqueDates) {
    if (date >= start30d) checked30d += 1
    if (date >= start7d) checked7d += 1
  }

  return {
    currentStreak,
    longestStreak,
    rate7d: Math.round((checked7d / 7) * 100),
    rate30d: Math.round((checked30d / 30) * 100),
    checked7d,
    checked30d,
    lastCheckInDate: uniqueDates[uniqueDates.length - 1],
  }
}

/** Compute expected vs actual progress pace and projected completion for a resolution. */
export function calculateResolutionPace(
  resolution: Resolution,
  entries: ProgressEntry[],
  today = localDateString(),
): ResolutionPace {
  const total = totalProgress(entries)
  const target = resolution.target
  const remaining = Math.max(0, round2(target - total))
  const percentComplete = round1(progressPercent(total, target))

  const start = parseISO(resolution.startDate)
  const end = parseISO(resolution.deadline)
  const now = parseISO(today)
  const daysTotal = Math.max(1, differenceInCalendarDays(end, start) + 1)

  if (total >= target && target > 0) {
    const daysElapsed = today < resolution.startDate
      ? 0
      : Math.min(daysTotal, Math.max(1, differenceInCalendarDays(now, start) + 1))
    return {
      status: 'completed',
      total,
      target,
      remaining: 0,
      percentComplete: 100,
      expectedPercent: Math.min(100, round1((daysElapsed / daysTotal) * 100)),
      deltaPercent: round1(100 - Math.min(100, (daysElapsed / daysTotal) * 100)),
      daysTotal,
      daysElapsed,
      daysRemaining: Math.max(0, differenceInCalendarDays(end, now)),
      requiredDailyRate: 0,
      currentDailyRate: daysElapsed > 0 ? round2(total / daysElapsed) : round2(total),
      projectedCompletionDate: null,
    }
  }

  if (today < resolution.startDate) {
    const currentDailyRate = 0
    return {
      status: total > 0 ? 'ahead' : 'not-started',
      total,
      target,
      remaining,
      percentComplete,
      expectedPercent: 0,
      deltaPercent: percentComplete,
      daysTotal,
      daysElapsed: 0,
      daysRemaining: Math.max(1, differenceInCalendarDays(end, now) + 1),
      requiredDailyRate: round2(remaining / daysTotal),
      currentDailyRate,
      projectedCompletionDate: null,
    }
  }

  if (today > resolution.deadline) {
    const currentDailyRate = round2(total / daysTotal)
    return {
      status: 'overdue',
      total,
      target,
      remaining,
      percentComplete,
      expectedPercent: 100,
      deltaPercent: round1(percentComplete - 100),
      daysTotal,
      daysElapsed: daysTotal,
      daysRemaining: 0,
      requiredDailyRate: null,
      currentDailyRate,
      projectedCompletionDate: currentDailyRate > 0 ? shiftLocalDate(today, Math.ceil(remaining / currentDailyRate)) : null,
    }
  }

  const daysElapsed = Math.max(1, differenceInCalendarDays(now, start) + 1)
  const daysRemaining = Math.max(1, differenceInCalendarDays(end, now) + 1)
  const expectedPercent = Math.min(100, round1((daysElapsed / daysTotal) * 100))
  const deltaPercent = round1(percentComplete - expectedPercent)
  const status: PaceStatus = deltaPercent >= 5 ? 'ahead' : deltaPercent <= -5 ? 'behind' : 'on-track'
  const currentDailyRate = round2(total / daysElapsed)
  const requiredDailyRate = round2(remaining / daysRemaining)
  const projectedCompletionDate =
    currentDailyRate > 0 ? shiftLocalDate(today, Math.ceil(remaining / currentDailyRate)) : null

  return {
    status,
    total,
    target,
    remaining,
    percentComplete,
    expectedPercent,
    deltaPercent,
    daysTotal,
    daysElapsed,
    daysRemaining,
    requiredDailyRate,
    currentDailyRate,
    projectedCompletionDate,
  }
}
