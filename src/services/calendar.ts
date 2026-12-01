import { FOLLOW_UP_SCOPES, googleAccessToken } from './auth'
import { firebaseReady } from './firebase'

export interface Meet { at: number; link: string; id: string }

interface MeetRequest {
  title: string
  start: Date
  minutes: number
  attendee?: string
  details: string
  replaceId?: string
}

/**
 * Puts a meeting with a Google Meet link in the user's own Google Calendar and invites the lead.
 * If the lead has an email, Google sends them the calendar invite too.
 */
export async function bookMeet(r: MeetRequest): Promise<Meet> {
  if (!firebaseReady) {
    await new Promise((res) => setTimeout(res, 500))
    return { at: r.start.getTime(), link: 'https://meet.google.com/abc-demo-xyz', id: 'demo' }
  }
  const token = await googleAccessToken(FOLLOW_UP_SCOPES)
  if (!token) throw new Error('Sign in with Google to book a Meet')
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  const end = new Date(r.start.getTime() + r.minutes * 60_000)
  const email = r.attendee && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.attendee) ? r.attendee : ''
  const body = {
    summary: r.title.slice(0, 200),
    description: r.details.slice(0, 2000),
    start: { dateTime: r.start.toISOString(), timeZone: tz },
    end: { dateTime: end.toISOString(), timeZone: tz },
    attendees: email ? [{ email }] : [],
    conferenceData: { createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: 'hangoutsMeet' } } },
    reminders: { useDefault: true },
  }
  const base = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'
  const url = r.replaceId
    ? `${base}/${encodeURIComponent(r.replaceId)}?conferenceDataVersion=1&sendUpdates=all`
    : `${base}?conferenceDataVersion=1&sendUpdates=all`
  const res = await fetch(url, {
    method: r.replaceId ? 'PATCH' : 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      sessionStorage.removeItem('leadcard.gtoken')
      throw new Error('Google needs you to allow Calendar again. Tap Book Meet once more.')
    }
    throw new Error('Google Calendar didn’t answer. Try again in a minute.')
  }
  const ev = await res.json() as { id: string; hangoutLink?: string; conferenceData?: { entryPoints?: { uri: string; entryPointType: string }[] } }
  const link = ev.hangoutLink || ev.conferenceData?.entryPoints?.find((e) => e.entryPointType === 'video')?.uri || ''
  if (!link.startsWith('https://meet.google.com/')) throw new Error('Google Calendar didn’t create a Meet link. Try again.')
  return { at: r.start.getTime(), link, id: ev.id }
}

/** "Tue, 2 Dec at 11:00 am" in the user's own clock. */
export const meetWhen = (at: number) => {
  const d = new Date(at)
  return `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} at ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase()}`
}
