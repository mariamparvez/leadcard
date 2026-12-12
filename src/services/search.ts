import { useMemo } from 'react'
import MiniSearch from 'minisearch'
import type { Lead } from './types'

/**
 * Card search, built into the app (no search server, so it's free and the data never leaves the phone).
 * Works like a small Elasticsearch: an index of every word on every card, ranked results,
 * typo tolerance ("karthk" finds Karthik), word starts ("north" finds Northwind),
 * and name matches ranked above company, role and notes. Phone numbers match on digits,
 * so "98400 21734", "+91-9840021734" and "21734" all find the same card.
 */

const digits = (s: string) => s.replace(/\D/g, '')

type Doc = { id: string; name: string; company: string; role: string; email: string; phone: string; website: string; notes: string; event: string }

const FIELDS: (keyof Doc)[] = ['name', 'company', 'role', 'email', 'phone', 'website', 'notes', 'event']
const BOOST = { name: 4, company: 2.5, role: 1.5, email: 1.5, phone: 1.5, event: 1, website: 1, notes: 0.8 }

function toDoc(l: Lead, eventName: (id: string) => string): Doc {
  const d = digits(l.phone || '')
  return {
    id: l.id,
    name: l.name || '',
    company: l.company || '',
    role: l.role || '',
    // "karthik@northwind.in" is searchable by "karthik" and by "northwind"
    email: (l.email || '').replace(/[@._-]/g, ' ') + ' ' + (l.email || ''),
    // full number plus the last 10 digits, so a search with or without the country code matches
    phone: [d, d.slice(-10)].join(' '),
    website: (l.website || '').replace(/^https?:\/\/(www\.)?/, '').replace(/[./]/g, ' '),
    notes: l.notes || '',
    event: eventName(l.eventId),
  }
}

export function buildIndex(leads: Lead[], eventName: (id: string) => string) {
  const ms = new MiniSearch<Doc>({
    fields: FIELDS as string[],
    storeFields: [],
    searchOptions: { boost: BOOST, prefix: true, fuzzy: (term) => (term.length > 3 ? 0.2 : false), combineWith: 'AND' },
  })
  ms.addAll(leads.map((l) => toDoc(l, eventName)))
  return ms
}

/** Ranked ids for a query. Falls back to "any word" when every word together finds nothing. */
export function runSearch(ms: MiniSearch<Doc>, q: string): string[] {
  const query = q.trim()
  if (!query) return []
  const num = digits(query)
  // A query that is mostly a phone number: match its digits anywhere in the number.
  if (num.length >= 4 && num.length >= query.replace(/[\s+()-]/g, '').length - 1) {
    const phones = phoneDocs.get(ms) ?? new Map<string, string>()
    return [...phones].filter(([, p]) => p.includes(num)).sort(([, a], [, b]) => Number(b.endsWith(num)) - Number(a.endsWith(num))).map(([id]) => id)
  }
  let hits = ms.search(query)
  if (!hits.length) hits = ms.search(query, { combineWith: 'OR' })
  return hits.map((r) => r.id as string)
}

const phoneDocs = new WeakMap<MiniSearch<Doc>, Map<string, string>>()

/** Builds (and rebuilds when cards change) the index for a set of cards, and returns the ranked matches. */
export function useLeadSearch(leads: Lead[], q: string, eventName: (id: string) => string): Lead[] | null {
  const ms = useMemo(() => {
    const idx = buildIndex(leads, eventName)
    phoneDocs.set(idx, new Map(leads.map((l) => [l.id, digits(l.phone || '')])))
    return idx
  }, [leads]) // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => {
    if (!q.trim()) return null
    const byId = new Map(leads.map((l) => [l.id, l]))
    return runSearch(ms, q).map((id) => byId.get(id)).filter((l): l is Lead => Boolean(l))
  }, [ms, q, leads])
}
