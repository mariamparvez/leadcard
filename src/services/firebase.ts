import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from 'firebase/firestore'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import { RECAPTCHA_SITE_KEY } from '../config'

/**
 * Firebase web config. These values are public identifiers (not secrets);
 * access is protected by Firestore security rules and authorized domains.
 * Set them in .env.local (dev) or as GitHub Actions variables (deploy).
 */
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

/** False until the config is filled in. The app then runs in demo mode on localStorage. */
export const firebaseReady = Boolean(config.apiKey && config.projectId && config.appId)

export let app: FirebaseApp | null = null
export let auth: Auth | null = null
export let db: Firestore | null = null

if (firebaseReady) {
  app = initializeApp(config)
  auth = getAuth(app)
  // Keep a copy of the user's own cards on the device (IndexedDB): opens instantly,
  // works offline, and saves made offline sync when the connection is back.
  // Cleared on sign-out (see store.signOut).
  try {
    db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
  } catch {
    db = getFirestore(app) // private browsing or no IndexedDB: memory cache only
  }
  // App Check proves requests come from this site, so card reading (Gemini) can't be abused by others.
  if (RECAPTCHA_SITE_KEY) {
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY), isTokenAutoRefreshEnabled: true })
  }
}
