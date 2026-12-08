import { useEffect, useState } from 'react'
import { localDateString } from '../domain/dates'

/** Keep mounted views aligned with the current local calendar day. */
export function useLocalToday(): string {
  const [today, setToday] = useState(localDateString)
  useEffect(() => {
    let timer: number | undefined
    function refresh() {
      window.clearTimeout(timer)
      const now = new Date()
      setToday(localDateString(now))
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
      // Check periodically as well: the system clock or timezone may change.
      timer = window.setTimeout(refresh, Math.max(1, Math.min(30_000, midnight.getTime() - now.getTime())))
    }
    refresh()
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return today
}
