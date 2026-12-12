import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Profile, Lead, LeadEvent, User } from './types'
import { clearIndexedDbPersistence, collection, deleteDoc, doc, increment, onSnapshot, setDoc, terminate, updateDoc, writeBatch } from 'firebase/firestore'
import { currentUser, signInWithGoogle, signOut as authSignOut, watchUser } from './auth'
import { db, firebaseReady } from './firebase'
import { leadLimitFor } from '../config'

/**
 * App state.
 * With Firebase configured: Firestore at users/{uid}/events/{id} and users/{uid}/leads/{id}
 * (photos are compressed JPEGs stored on the lead document).
 * Without it: demo mode in localStorage, with a sample event.
 */
const LEADS = 'leadcard.leads'
const EVENTS = 'leadcard.events'
const ACTIVE = 'leadcard.activeEvent'
const PROFILE = 'leadcard.profile'

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage full */
  }
}
/** Firestore rejects undefined fields. */
function clean<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
const today = () => new Date().toISOString().slice(0, 10)

function seed(): { events: LeadEvent[]; leads: Lead[] } {
  const ev: LeadEvent = { id: 'evt-demo', name: 'Chennai Founders Meetup', venue: 'ITC Grand Chola, Chennai', date: today(), start: '11:00', end: '17:00' }
  const base = new Date(`${ev.date}T11:20:00`).getTime()
  const rows: [string, string, string, string, string, boolean, string][] = [
    ['Karthik Raman', 'Northwind Logistics', 'Head of Partnerships', '+91 98400 21734', 'karthik@northwind.in', true, 'Wants a pilot for 3 warehouses before March'],
    ['Ananya Iyer', 'Brightpath Health', 'Product Director', '+91 99620 55108', 'ananya.iyer@brightpath.co', false, 'Hiring a design lead'],
    ['Rohit Menon', 'Kovai Textiles', 'Founder & CEO', '+91 94430 77821', 'rohit@kovaitex.com', true, 'Asked for pricing deck'],
    ['Divya Krishnan', 'Saffron Studio', 'Creative Director', '+91 98410 66320', 'divya@saffron.studio', false, ''],
    ['Fatima Sheikh', 'Lumen Fintech', 'VP Engineering', '+91 90030 41296', 'fatima@lumenpay.io', false, 'Met at the payments panel'],
    ['Arjun Nair', 'Tidepool Ventures', 'Partner', '+91 98844 10257', 'arjun@tidepool.vc', true, 'Intro to portfolio companies'],
  ]
  const leads = rows.map(([name, company, role, phone, email, priority, notes], i) => ({
    id: uid(), eventId: ev.id, name, company, role, phone, email,
    website: email.split('@')[1], notes, priority, called: false, createdAt: base + i * 47 * 60000,
  }))
  return { events: [ev], leads }
}

interface Store {
  user: User | null
  ready: boolean
  demo: boolean
  signIn: () => Promise<void>
  signOut: () => Promise<void>
  events: LeadEvent[]
  activeEvent: LeadEvent | null
  setActiveEvent: (id: string) => void
  saveEvent: (e: LeadEvent) => void
  /** Cards not in Trash. */
  leads: Lead[]
  eventLeads: Lead[]
  /** Cards in Trash, newest first. */
  trash: Lead[]
  moveToTrash: (ids: string[]) => void
  restore: (ids: string[]) => void
  /** Deletes for good and frees the free-plan slots. */
  deleteForever: (ids: string[]) => Promise<void>
  addLead: (l: Lead) => void
  updateLead: (id: string, patch: Partial<Lead>) => void
  removeLead: (id: string) => void
  /** Paid plan. Set by Mariam in Firestore at plans/{uid} once a Razorpay payment arrives. */
  plan: Plan
  canAddLead: boolean
  freeLeft: number
  leadLimit: number
  /** How the user introduces themselves in follow-ups. null until set up. */
  profile: Profile | null
  saveProfile: (p: Profile) => void
  /** The lead whose follow-up sheet is open (after ticking Call first). */
  followUpId: string | null
  openFollowUp: (id: string | null) => void
}

export interface Plan {
  pro: boolean
  /** End of the paid year, in ms. */
  until?: number
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const demo = !firebaseReady
  const [user, setUser] = useState<User | null>(demo ? currentUser() : null)
  const [ready, setReady] = useState(demo)
  const [events, setEvents] = useState<LeadEvent[]>(() => (demo ? load(EVENTS, []) : []))
  const [allLeads, setLeads] = useState<Lead[]>(() => (demo ? load(LEADS, []) : []))
  const [activeId, setActiveId] = useState<string | null>(() => load(ACTIVE, null))
  const [plan, setPlan] = useState<Plan>({ pro: false })
  // Server-side lead counter (users/{uid}/meta/usage). null = not created yet.
  const [usage, setUsage] = useState<number | null>(null)
  const [profile, setProfile] = useState<Profile | null>(() => load<Profile | null>(PROFILE, null))
  const [followUpId, setFollowUpId] = useState<string | null>(null)

  useEffect(() => save(ACTIVE, activeId), [activeId])
  useEffect(() => { if (demo) save(EVENTS, events) }, [demo, events])
  useEffect(() => { if (demo) save(LEADS, allLeads) }, [demo, allLeads])
  useEffect(() => { if (profile) save(PROFILE, profile) }, [profile])

  // Firebase: follow the signed-in user and their data live.
  useEffect(() => {
    if (demo) return
    let unsubs: (() => void)[] = []
    const stop = watchUser((u) => {
      unsubs.forEach((f) => f())
      unsubs = []
      setUser(u)
      setEvents([])
      setLeads([])
      if (u && db) {
        unsubs.push(onSnapshot(collection(db, 'users', u.uid, 'events'), (snap) =>
          setEvents(snap.docs.map((d) => ({ ...(d.data() as LeadEvent), id: d.id })).sort((a, b) => b.date.localeCompare(a.date)))))
        unsubs.push(onSnapshot(doc(db, 'plans', u.uid), (d) => {
          const p = d.data() as { pro?: boolean; until?: { toMillis?: () => number } | number } | undefined
          const until = typeof p?.until === 'number' ? p.until : p?.until?.toMillis?.()
          setPlan({ pro: Boolean(p?.pro) && (!until || until > Date.now()), until })
        }, () => setPlan({ pro: false })))
        unsubs.push(onSnapshot(doc(db, 'users', u.uid, 'meta', 'profile'), (d) =>
          { if (d.exists()) setProfile({ name: '', business: '', pitch: '', country: '91', ...d.data() } as Profile) },
        () => { /* keep the copy saved on this device */ }))
        unsubs.push(onSnapshot(doc(db, 'users', u.uid, 'meta', 'usage'), (d) =>
          setUsage(d.exists() ? Number(d.data().count) || 0 : null), () => setUsage(null)))
        unsubs.push(onSnapshot(collection(db, 'users', u.uid, 'leads'), (snap) =>
          setLeads(snap.docs.map((d) => ({ ...(d.data() as Lead), id: d.id })))))
      }
      setReady(true)
    })
    return () => { stop(); unsubs.forEach((f) => f()) }
  }, [demo])

  const signIn = useCallback(async () => {
    const u = await signInWithGoogle()
    if (demo && events.length === 0) {
      const s = seed()
      setEvents(s.events)
      setLeads(s.leads)
      setActiveId(s.events[0].id)
    }
    setUser(u)
  }, [demo, events.length])

  const signOut = useCallback(async () => {
    await authSignOut()
    setUser(null)
    // Wipe the on-device copy of this user's cards, so the next person on this phone can't see them.
    if (db) {
      try { await terminate(db); await clearIndexedDbPersistence(db) } catch { /* nothing cached */ }
      window.location.reload()
    }
  }, [])

  const value = useMemo<Store>(() => {
    const activeEvent = events.find((e) => e.id === activeId) ?? events[0] ?? null
    const ref = (kind: 'events' | 'leads', id: string) => doc(db!, 'users', user!.uid, kind, id)
    const remote = !demo && db && user
    const leads = allLeads.filter((l) => !l.deletedAt)
    const trash = allLeads.filter((l) => l.deletedAt).sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0))
    const used = remote && usage !== null ? usage : allLeads.length
    const patchMany = (ids: string[], patch: Partial<Lead>) => {
      if (remote) {
        for (let i = 0; i < ids.length; i += 400) {
          const b = writeBatch(db!)
          ids.slice(i, i + 400).forEach((id) => b.update(ref('leads', id), clean(patch)))
          b.commit().catch(fail('update the cards'))
        }
      } else setLeads((all) => all.map((l) => (ids.includes(l.id) ? { ...l, ...patch } : l)))
    }
    const limit = leadLimitFor(user?.email)
    const freeLeft = Math.max(0, limit - used)
    const usageRef = () => doc(db!, 'users', user!.uid, 'meta', 'usage')
    const fail = (what: string) => (err: unknown) => console.error(`LeadCard: couldn't ${what}`, err)
    return {
      plan,
      canAddLead: plan.pro || used < limit,
      leadLimit: limit,
      freeLeft,
      profile,
      saveProfile: (pr) => {
        setProfile(pr)
        if (remote) setDoc(doc(db!, 'users', user!.uid, 'meta', 'profile'), pr).catch(fail('save your intro'))
      },
      followUpId,
      openFollowUp: setFollowUpId,
      user, ready, demo, signIn, signOut, events, activeEvent,
      setActiveEvent: setActiveId,
      saveEvent: (e) => {
        if (remote) setDoc(ref('events', e.id), clean(e)).catch(fail('save the event'))
        else setEvents((all) => (all.some((x) => x.id === e.id) ? all.map((x) => (x.id === e.id ? e : x)) : [...all, e]))
        setActiveId(e.id)
      },
      leads,
      eventLeads: activeEvent ? leads.filter((l) => l.eventId === activeEvent.id) : [],
      trash,
      moveToTrash: (ids) => patchMany(ids, { deletedAt: Date.now() }),
      restore: (ids) => patchMany(ids, { deletedAt: 0 }),
      deleteForever: async (ids) => {
        if (!remote) { setLeads((all) => all.filter((l) => !ids.includes(l.id))); return }
        // The server lets the usage counter drop by exactly one per deleted card, so delete one at a time.
        let left = usage ?? 0
        for (const id of ids) {
          if (left > 0) {
            const b = writeBatch(db!)
            b.delete(ref('leads', id))
            b.set(usageRef(), { count: increment(-1), last: id }, { merge: true })
            await b.commit()
            left -= 1
          } else await deleteDoc(ref('leads', id))
        }
      },
      addLead: (l) => {
        if (remote) {
          // The lead and the usage counter are saved together; the server checks the free limit.
          const b = writeBatch(db!)
          b.set(ref('leads', l.id), clean(l))
          b.set(usageRef(), { count: increment(1), last: l.id }, { merge: true })
          b.commit().catch(fail('save the lead'))
        } else setLeads((all) => [...all, l])
      },
      updateLead: (id, patch) => {
        if (remote) updateDoc(ref('leads', id), clean(patch)).catch(fail('update the lead'))
        else setLeads((all) => all.map((l) => (l.id === id ? { ...l, ...patch } : l)))
      },
      removeLead: (id) => {
        if (remote) {
          if (usage && usage > 0) {
            const b = writeBatch(db!)
            b.delete(ref('leads', id))
            b.set(usageRef(), { count: increment(-1), last: id }, { merge: true })
            b.commit().catch(fail('delete the lead'))
          } else deleteDoc(ref('leads', id)).catch(fail('delete the lead'))
        } else setLeads((all) => all.filter((l) => l.id !== id))
      },
    }
  }, [user, ready, demo, signIn, signOut, events, activeId, allLeads, plan, usage, profile, followUpId])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore must be used inside StoreProvider')
  return s
}


export function fmtTime(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  const d = new Date()
  d.setHours(h, m)
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function eventStatus(e: LeadEvent, now = new Date()): 'upcoming' | 'live' | 'ended' {
  const s = new Date(`${e.date}T${e.start}`)
  const end = new Date(`${e.date}T${e.end}`)
  if (now < s) return 'upcoming'
  if (now > end) return 'ended'
  return 'live'
}
