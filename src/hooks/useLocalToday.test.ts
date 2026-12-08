import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useLocalToday } from './useLocalToday'

afterEach(() => { vi.useRealTimers() })

describe('useLocalToday', () => {
  it('updates mounted views when midnight passes', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 7, 23, 59, 59))
    const { result, unmount } = renderHook(useLocalToday)
    expect(result.current).toBe('2026-12-07')
    act(() => { vi.advanceTimersByTime(1000) })
    expect(result.current).toBe('2026-12-08')
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
  it('recalculates the day on focus after a clock jump', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 7, 12))
    const { result, unmount } = renderHook(useLocalToday)
    vi.setSystemTime(new Date(2026, 11, 9, 12))
    act(() => { window.dispatchEvent(new Event('focus')) })
    expect(result.current).toBe('2026-12-09')
    unmount()
  })
})
