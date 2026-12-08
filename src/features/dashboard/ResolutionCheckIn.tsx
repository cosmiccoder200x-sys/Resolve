import { useEffect, useState } from 'react'
import { Glop } from '../../components/Glop'
import { repository } from '../../data/repository'
import type { ResolutionReview } from '../../domain/types'
import { calendarDaysBetween, localDateString } from '../../domain/dates'
import { useLocalToday } from '../../hooks/useLocalToday'

export function ResolutionCheckIn() {
  const today = useLocalToday()
  const [rating, setRating] = useState(3)
  const [reflection, setReflection] = useState('')
  const [nextStep, setNextStep] = useState('')
  const [saved, setSaved] = useState(false)
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() => typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)
  const [latest, setLatest] = useState<ResolutionReview | undefined>()
  const [error, setError] = useState('')

  useEffect(() => {
    void repository.latestReview().then(review => {
      setLatest(review)
      if (review) { setRating(review.rating); setReflection(review.reflection); setNextStep(review.nextStep) }
    }).catch(() => setError('Your check-in could not be loaded from this device.'))
  }, [])

  async function save() {
    setError('')
    try {
      await repository.saveReview({ date: localDateString(), rating, reflection, nextStep })
      setLatest(await repository.latestReview())
      setSaved(true)
      window.setTimeout(() => setSaved(false), 2500)
    } catch { setError('Could not save your check-in. Please try again.') }
  }

  async function enableNotifications() {
    if (typeof Notification === 'undefined') { setPermission('unsupported'); return }
    const result = await Notification.requestPermission()
    setPermission(result)
    if (result === 'granted') new Notification('Glop from Resolve', { body: 'Your goals are waiting for you. A little progress counts!', icon: `${import.meta.env.BASE_URL}mascot/glop-pixel.png` })
  }

  const daysSince = latest ? calendarDaysBetween(latest.date, today) : null
  return <section className="glop-checkin surface-panel" aria-labelledby="checkin-title">
    <div className="glop-checkin-intro"><Glop mood="thinking" size="large" /><div><p className="eyebrow">A moment with Glop</p><h2 id="checkin-title" className="section-title">How are your resolutions feeling?</h2><p>Progress isn't always a straight line. Take a moment to check in with yourself.</p></div></div>
    {latest && daysSince !== null && daysSince < 7 && <p className="checkin-last">Last check-in: {latest.date}. You can update it whenever you need.</p>}
    <div className="checkin-rating"><span className="field-label">How would you rate your progress?</span><div className="rating-options" role="group" aria-label="Rate your progress from 1 to 5">{[1,2,3,4,5].map(value => <button type="button" key={value} className={rating === value ? 'rating-option selected' : 'rating-option'} onClick={() => setRating(value)} aria-pressed={rating === value}>{value}</button>)}</div><div className="rating-ends"><span>Having a tough time</span><span>Going really well</span></div></div>
    <label className="field checkin-field"><span>What's been going well, or getting in the way?</span><textarea rows={2} value={reflection} onChange={event => setReflection(event.target.value)} placeholder="Be honest. This is your space." /></label>
    <label className="field checkin-field"><span>What's one small thing you can try next?</span><input value={nextStep} onChange={event => setNextStep(event.target.value)} placeholder="Make it achievable..." /></label>
    {error && <p className="error-message">{error}</p>}
    <div className="checkin-actions"><button className="button-primary" type="button" onClick={() => void save()}>Save check-in</button>{saved && <span className="saved-note" role="status">Saved on this device ✓</span>}</div>
    <div className="notification-row"><div><strong>Gentle reminders</strong><p>Allow browser notifications for a nudge when Resolve is open.</p></div><button className="button-secondary" type="button" onClick={() => void enableNotifications()} disabled={permission === 'granted' || permission === 'denied' || permission === 'unsupported'}>{permission === 'granted' ? 'Enabled' : permission === 'denied' ? 'Blocked in browser' : permission === 'unsupported' ? 'Not supported' : 'Enable'}</button></div>
    <p className="privacy-note">Your reflections stay in this browser. Resolve does not send them to a server.</p>
  </section>
}
