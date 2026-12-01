import { googleAccessToken } from './auth'
import { firebaseReady } from './firebase'
import type { Lead, LeadEvent } from './types'

export const SHEET_COLUMNS = ['Call first', 'Name', 'Company', 'Role', 'Phone', 'Email', 'Website', 'Notes', 'Called', 'Email sent', 'WhatsApp sent', 'Google Meet', 'Meet link', 'Captured at'] as const

export function sortForSheet(leads: Lead[]): Lead[] {
  return [...leads].sort((a, b) => Number(b.priority) - Number(a.priority) || a.createdAt - b.createdAt)
}

const when = (t: number) => new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

export function toSheetRows(leads: Lead[]): string[][] {
  return sortForSheet(leads).map((l) => [
    l.priority ? 'Yes' : '', l.name, l.company, l.role, l.phone, l.email, l.website, l.notes,
    l.called ? 'Yes' : '',
    l.emailedAt ? `✓ ${when(l.emailedAt)}` : '',
    l.whatsappedAt ? `✓ ${when(l.whatsappedAt)}` : '',
    l.meetAt ? when(l.meetAt) : '', l.meetLink ?? '',
    new Date(l.createdAt).toLocaleString(),
  ])
}

const API = 'https://sheets.googleapis.com/v4/spreadsheets'

async function call(token: string, url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      sessionStorage.removeItem('leadcard.gtoken')
      throw new Error('Google needs you to sign in again. Tap Send once more.')
    }
    throw new Error('Google Sheets didn’t answer. Try again in a minute.')
  }
  return res.json()
}

const YELLOW = { red: 1, green: 0.965, blue: 0.769 }
const RED = { red: 0.988, green: 0.255, blue: 0.239 }

/**
 * Creates the event's Google Sheet in the user's own Drive (or rewrites it if it exists),
 * with two tabs: "Call first" and "All cards". Call-first rows are filled yellow.
 * Returns the Sheet URL.
 */
export async function sendEventToSheet(event: LeadEvent, leads: Lead[]): Promise<string> {
  if (!firebaseReady) {
    await new Promise((r) => setTimeout(r, 1200))
    return 'https://docs.google.com/spreadsheets/'
  }
  const token = await googleAccessToken()
  if (!token) throw new Error('Sign in with Google again to send to Sheets.')

  let id = event.sheetUrl?.match(/\/d\/([\w-]+)/)?.[1]
  let tabs: { title: string; id: number }[] = []

  const readTabs = async () => {
    const meta = await call(token, `${API}/${id}?fields=sheets.properties`, 'GET')
    tabs = meta.sheets.map((s: { properties: { title: string; sheetId: number } }) => ({ title: s.properties.title, id: s.properties.sheetId }))
  }

  if (id) {
    try { await readTabs() } catch { id = undefined } // Sheet was deleted: make a new one
  }
  if (!id) {
    const created = await call(token, API, 'POST', {
      properties: { title: `LeadCard: ${event.name} (${event.date})` },
      sheets: [{ properties: { title: 'Call first' } }, { properties: { title: 'All cards' } }],
    })
    id = created.spreadsheetId as string
    await readTabs()
  }

  const all = toSheetRows(leads)
  const hot = all.filter((r) => r[0] === 'Yes')
  const header = [...SHEET_COLUMNS]

  await call(token, `${API}/${id}/values:batchClear`, 'POST', { ranges: ['Call first', 'All cards'] })
  await call(token, `${API}/${id}/values:batchUpdate`, 'POST', {
    valueInputOption: 'RAW',
    data: [
      { range: 'Call first!A1', values: [header, ...hot] },
      { range: 'All cards!A1', values: [header, ...all] },
    ],
  })

  const fmt = (sheetId: number, hotRows: number) => [
    { repeatCell: { range: { sheetId }, cell: { userEnteredFormat: {} }, fields: 'userEnteredFormat' } },
    { repeatCell: { range: { sheetId, startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { backgroundColor: RED, textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } } } }, fields: 'userEnteredFormat(backgroundColor,textFormat)' } },
    ...(hotRows ? [{ repeatCell: { range: { sheetId, startRowIndex: 1, endRowIndex: 1 + hotRows }, cell: { userEnteredFormat: { backgroundColor: YELLOW } }, fields: 'userEnteredFormat.backgroundColor' } }] : []),
    { updateSheetProperties: { properties: { sheetId, gridProperties: { frozenRowCount: 1 } }, fields: 'gridProperties.frozenRowCount' } },
    { autoResizeDimensions: { dimensions: { sheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: header.length } } },
  ]

  const t = (name: string) => tabs.find((x) => x.title === name)?.id ?? 0
  await call(token, `${API}/${id}:batchUpdate`, 'POST', {
    requests: [...fmt(t('Call first'), hot.length), ...fmt(t('All cards'), hot.length)],
  })

  return `https://docs.google.com/spreadsheets/d/${id}/edit`
}
