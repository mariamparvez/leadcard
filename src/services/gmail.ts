import { FOLLOW_UP_SCOPES, googleAccessToken } from './auth'
import { firebaseReady } from './firebase'

const b64url = (s: string) => {
  const bytes = new TextEncoder().encode(s)
  let bin = ''
  bytes.forEach((b) => { bin += String.fromCharCode(b) })
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const b64 = (s: string) => { const bytes = new TextEncoder().encode(s); let bin = ''; bytes.forEach((b) => { bin += String.fromCharCode(b) }); return btoa(bin) }
const header = (v: string) => v.replace(/[\r\n]+/g, ' ').trim()

/** Sends straight from the user's own Gmail (they see it in Sent). */
export async function sendGmail(to: string, subject: string, body: string): Promise<void> {
  const addr = header(to)
  if (!/^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(addr)) throw new Error('That email address looks wrong')
  if (!firebaseReady) { await new Promise((r) => setTimeout(r, 500)); return }
  const token = await googleAccessToken(FOLLOW_UP_SCOPES)
  if (!token) throw new Error('Sign in with Google to send email')
  const mime = [
    `To: ${addr}`,
    `Subject: =?UTF-8?B?${b64(header(subject))}?=`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64(body).replace(/(.{76})/g, '$1\r\n'),
  ].join('\r\n')
  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: b64url(mime) }),
  })
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) sessionStorage.removeItem('leadcard.gtoken')
    throw new Error(`Gmail said ${res.status}`)
  }
}
