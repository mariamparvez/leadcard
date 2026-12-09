import type { Lead, LeadEvent, Profile } from './types'
import { meetWhen } from './calendar'

/** The user's intro is "ready" once we know at least their name. */
export const introReady = (p: Profile | null | undefined) => Boolean(p && p.name.trim())

const firstName = (full: string) => full.trim().split(/\s+/)[0] || 'there'

function when(event: LeadEvent | undefined) {
  if (!event) return 'recently'
  const today = new Date().toISOString().slice(0, 10)
  if (event.date === today) return 'today'
  const d = new Date(`${event.date}T00:00`)
  return `on ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`
}

export interface FollowUp { subject: string; body: string }

/** One message, used for both WhatsApp and email. The user can edit it before sending. */
export function buildFollowUp(profile: Profile, lead: Lead, event?: LeadEvent, opts: { invite?: { at: number } } = {}): FollowUp {
  const me = profile.name.trim()
  const biz = profile.business.trim()
  const where = event?.name ? `at ${event.name} ${when(event)}` : when(event)
  const lines = [
    `Hi ${firstName(lead.name)},`,
    '',
    `I'm ${me}${biz ? ` from ${biz}` : ''}. We met ${where}${lead.company ? `. It was great hearing about ${lead.company}` : ''}.`,
  ]
  if (profile.pitch.trim()) lines.push(profile.pitch.trim())
  lines.push('', opts.invite
    ? `I'd love to continue the conversation, so I've set up a quick Google Meet for ${meetWhen(opts.invite.at)}. The joining link is in this invite. If that time doesn't suit you, just reply with one that does.`
    : lead.meetLink && lead.meetAt
    ? `I'd love to continue the conversation, so I've set up a quick Google Meet for ${meetWhen(lead.meetAt)}:\n${lead.meetLink}\nIf that time doesn't suit you, just reply with one that does.`
    : `I'd love to continue the conversation. What time works for you to connect this week?`)
  lines.push('', `Thanks,`, me)
  return {
    subject: event?.name ? `Great meeting you at ${event.name}` : `Great meeting you`,
    body: lines.join('\n'),
  }
}

/** Phone number in the international digits-only form WhatsApp links need. */
export function waNumber(phone: string, country = '91') {
  const raw = phone.trim()
  let d = raw.replace(/\D/g, '')
  if (!d) return ''
  if (raw.startsWith('+') || raw.startsWith('00')) return raw.startsWith('00') ? d.slice(2) : d
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
  if (d.length <= 10) d = `${country.replace(/\D/g, '') || '91'}${d}`
  return d
}

export const whatsappLink = (phone: string, text: string, country?: string) =>
  `https://wa.me/${waNumber(phone, country)}?text=${encodeURIComponent(text)}`

/**
 * Opens a ready-to-send email with the subject and message filled in.
 * Phones: a mailto link, which the Gmail app fills in properly (it ignores Gmail web links).
 * Computers: Gmail in the browser.
 */
export function gmailLink(to: string, subject: string, body: string) {
  const addr = to.replace(/[^\w.+@-]/g, '')
  const phone = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  return phone
    // Mail apps need CRLF line breaks, or paragraphs run together.
    ? `mailto:${addr}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`
    : `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(addr)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
