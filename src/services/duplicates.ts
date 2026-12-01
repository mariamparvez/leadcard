import type { Lead } from './types'

/** Last 10 digits, so "+91 98845 11223" and "098845-11223" match. */
export const normPhone = (p: string) => {
  const d = (p || '').replace(/\D/g, '')
  return d.length >= 10 ? d.slice(-10) : d.length >= 6 ? d : ''
}
export const normEmail = (e: string) => (e || '').trim().toLowerCase()

export interface Duplicate { lead: Lead; on: ('email' | 'phone')[]; samePerson: boolean }

/** Another saved card with the same email or phone number, from any event. */
export function findDuplicate(leads: Lead[], f: { name: string; role: string; phone: string; email: string }, exceptId?: string): Duplicate | null {
  const ph = normPhone(f.phone)
  const em = normEmail(f.email)
  if (!ph && !em) return null
  for (const l of leads) {
    if (l.id === exceptId) continue
    const on: Duplicate['on'] = []
    if (em && normEmail(l.email) === em) on.push('email')
    if (ph && normPhone(l.phone) === ph) on.push('phone')
    if (on.length) {
      const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
      return { lead: l, on, samePerson: same(l.name, f.name) && same(l.role, f.role) }
    }
  }
  return null
}

export const matchedText = (on: Duplicate['on']) =>
  on.length === 2 ? 'email and phone number' : on[0] === 'email' ? 'email' : 'phone number'
