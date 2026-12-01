import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut as fbSignOut } from 'firebase/auth'
import { auth, firebaseReady } from './firebase'
import type { User } from './types'

const KEY = 'leadcard.user'
const TOKEN = 'leadcard.gtoken'

// drive.file: LeadCard can only see the Sheets it creates, nothing else in Drive.
const SCOPES = ['https://www.googleapis.com/auth/drive.file']

// calendar.events is asked for only when someone first books a Google Meet from a follow-up.
export const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events'
// gmail.send: send-only. LeadCard can't read anyone's inbox.
export const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.send'
/** Asked for together, once, the first time someone sends a follow-up. */
export const FOLLOW_UP_SCOPES = [CALENDAR_SCOPE, GMAIL_SCOPE]

function provider(extra: string[] = []) {
  const p = new GoogleAuthProvider()
  ;[...SCOPES, ...extra].forEach((s) => p.addScope(s))
  p.setCustomParameters({ prompt: 'select_account' })
  return p
}

function keepToken(accessToken?: string, scopes: string[] = []) {
  if (!accessToken) return
  // Google access tokens last about an hour.
  sessionStorage.setItem(TOKEN, JSON.stringify({ t: accessToken, exp: Date.now() + 55 * 60_000, s: scopes }))
}

/** Google OAuth access token. Re-opens the Google popup if it expired or lacks a scope we now need. */
export async function googleAccessToken(extra: string[] = []): Promise<string | null> {
  try {
    const raw = sessionStorage.getItem(TOKEN)
    if (raw) {
      const { t, exp, s = [] } = JSON.parse(raw) as { t: string; exp: number; s?: string[] }
      if (Date.now() < exp && extra.every((x) => s.includes(x))) return t
    }
  } catch { /* ignore */ }
  if (!auth) return null
  const res = await signInWithPopup(auth, provider(extra))
  const token = GoogleAuthProvider.credentialFromResult(res)?.accessToken
  keepToken(token, extra)
  return token ?? null
}

export async function signInWithGoogle(): Promise<User> {
  if (firebaseReady && auth) {
    const res = await signInWithPopup(auth, provider())
    keepToken(GoogleAuthProvider.credentialFromResult(res)?.accessToken)
    const u = res.user
    return { uid: u.uid, name: u.displayName ?? 'You', email: u.email ?? '', photoURL: u.photoURL ?? undefined }
  }
  // Demo mode
  await new Promise((r) => setTimeout(r, 600))
  const user: User = { uid: 'demo-user', name: 'Demo user', email: 'demo@leadcard.app' }
  localStorage.setItem(KEY, JSON.stringify(user))
  return user
}

export async function signOut(): Promise<void> {
  sessionStorage.removeItem(TOKEN)
  localStorage.removeItem(KEY)
  if (auth) await fbSignOut(auth)
}

export function currentUser(): User | null {
  if (firebaseReady) return null // resolved by watchUser
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as User) : null
  } catch {
    return null
  }
}

/** Calls back with the signed-in user (or null). Returns an unsubscribe function. */
export function watchUser(cb: (u: User | null) => void): () => void {
  if (!auth) {
    cb(currentUser())
    return () => {}
  }
  return onAuthStateChanged(auth, (u) =>
    cb(u ? { uid: u.uid, name: u.displayName ?? 'You', email: u.email ?? '', photoURL: u.photoURL ?? undefined } : null),
  )
}
