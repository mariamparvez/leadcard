import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut as fbSignOut } from 'firebase/auth'
import { auth, firebaseReady } from './firebase'
import type { User } from './types'

const KEY = 'leadcard.user'
const TOKEN = 'leadcard.gtoken'

// drive.file: LeadCard can only see the Sheets it creates, nothing else in Drive.
const SCOPES = ['https://www.googleapis.com/auth/drive.file']

function provider() {
  const p = new GoogleAuthProvider()
  SCOPES.forEach((s) => p.addScope(s))
  p.setCustomParameters({ prompt: 'select_account' })
  return p
}

function keepToken(accessToken?: string) {
  if (!accessToken) return
  // Google access tokens last about an hour.
  sessionStorage.setItem(TOKEN, JSON.stringify({ t: accessToken, exp: Date.now() + 55 * 60_000 }))
}

/** Google OAuth access token for Sheets/Drive calls. Re-opens the Google popup if it expired. */
export async function googleAccessToken(): Promise<string | null> {
  try {
    const raw = sessionStorage.getItem(TOKEN)
    if (raw) {
      const { t, exp } = JSON.parse(raw) as { t: string; exp: number }
      if (Date.now() < exp) return t
    }
  } catch { /* ignore */ }
  if (!auth) return null
  const res = await signInWithPopup(auth, provider())
  const token = GoogleAuthProvider.credentialFromResult(res)?.accessToken
  keepToken(token)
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
