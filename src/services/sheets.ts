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

export interface Totals { cards: number; callFirst: number; called: number; emailed: number; whatsapped: number; meets: number; followedUp: number }

export function totals(leads: Lead[]): Totals {
  return {
    cards: leads.length,
    callFirst: leads.filter((l) => l.priority).length,
    called: leads.filter((l) => l.called).length,
    emailed: leads.filter((l) => l.emailedAt).length,
    whatsapped: leads.filter((l) => l.whatsappedAt).length,
    meets: leads.filter((l) => l.meetAt).length,
    followedUp: leads.filter((l) => l.emailedAt || l.whatsappedAt || l.meetAt).length,
  }
}

const REPORT_TABS = ['Dashboard', 'Cards', 'Events'] as const

/**
 * One report across every event, in a Google Sheet in the user's own Drive:
 * Dashboard (totals), Cards (every card, with its event), Events (one row per event).
 * Reuses the same Sheet each time if it still exists. Returns the Sheet URL.
 */
export async function sendReportToSheet(events: LeadEvent[], leads: Lead[], existingUrl?: string): Promise<string> {
  if (!firebaseReady) {
    await new Promise((r) => setTimeout(r, 1200))
    return 'https://docs.google.com/spreadsheets/'
  }
  const token = await googleAccessToken()
  if (!token) throw new Error('Sign in with Google again to send the report.')

  let id = existingUrl?.match(/\/d\/([\w-]+)/)?.[1]
  let tabs: { title: string; id: number }[] = []
  const readTabs = async () => {
    const meta = await call(token, `${API}/${id}?fields=sheets.properties`, 'GET')
    tabs = meta.sheets.map((s: { properties: { title: string; sheetId: number } }) => ({ title: s.properties.title, id: s.properties.sheetId }))
  }
  if (id) { try { await readTabs() } catch { id = undefined } }
  if (!id) {
    const created = await call(token, API, 'POST', {
      properties: { title: 'LeadCard report' },
      sheets: REPORT_TABS.map((title) => ({ properties: { title } })),
    })
    id = created.spreadsheetId as string
    await readTabs()
  }
  const missing = REPORT_TABS.filter((t) => !tabs.some((x) => x.title === t))
  if (missing.length) {
    await call(token, `${API}/${id}:batchUpdate`, 'POST', { requests: missing.map((title) => ({ addSheet: { properties: { title } } })) })
    await readTabs()
  }

  const evName = (eid: string) => events.find((e) => e.id === eid)?.name ?? ''
  const t = totals(leads)
  const pct = (n: number) => (t.cards ? `${Math.round((n / t.cards) * 100)}%` : '0%')
  const dashboard = [
    ['LeadCard report', `Updated ${new Date().toLocaleString()}`],
    [],
    ['', 'Count', 'Share of cards'],
    ['Cards collected', String(t.cards), ''],
    ['Call first', String(t.callFirst), pct(t.callFirst)],
    ['Called', String(t.called), pct(t.called)],
    ['Followed up', String(t.followedUp), pct(t.followedUp)],
    ['Email sent', String(t.emailed), pct(t.emailed)],
    ['WhatsApp sent', String(t.whatsapped), pct(t.whatsapped)],
    ['Google Meet booked', String(t.meets), pct(t.meets)],
    ['Not followed up yet', String(t.cards - t.followedUp), pct(t.cards - t.followedUp)],
    ['Events', String(events.length), ''],
  ]
  const cardRows = sortForSheet(leads).map((l) => [evName(l.eventId), ...toSheetRows([l])[0]])
  const eventRows = [...events].sort((a, b) => b.date.localeCompare(a.date)).map((e) => {
    const s = totals(leads.filter((l) => l.eventId === e.id))
    return [e.name, e.date, e.venue, String(s.cards), String(s.callFirst), String(s.called), String(s.followedUp), String(s.emailed), String(s.whatsapped), String(s.meets), e.sheetUrl ?? '']
  })

  await call(token, `${API}/${id}/values:batchClear`, 'POST', { ranges: [...REPORT_TABS] })
  await call(token, `${API}/${id}/values:batchUpdate`, 'POST', {
    valueInputOption: 'RAW',
    data: [
      { range: 'Dashboard!A1', values: dashboard },
      { range: 'Cards!A1', values: [['Event', ...SHEET_COLUMNS], ...cardRows] },
      { range: 'Events!A1', values: [['Event', 'Date', 'Venue', 'Cards', 'Call first', 'Called', 'Followed up', 'Email sent', 'WhatsApp sent', 'Google Meet', 'Event Sheet'], ...eventRows] },
    ],
  })

  const tab = (name: string) => tabs.find((x) => x.title === name)?.id ?? 0
  const head = (sheetId: number, row: number, cols: number) => ({ repeatCell: { range: { sheetId, startRowIndex: row, endRowIndex: row + 1, startColumnIndex: 0, endColumnIndex: cols }, cell: { userEnteredFormat: { backgroundColor: RED, textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } } } }, fields: 'userEnteredFormat(backgroundColor,textFormat)' } })
  const reset = (sheetId: number) => ({ repeatCell: { range: { sheetId }, cell: { userEnteredFormat: {} }, fields: 'userEnteredFormat' } })
  const fit = (sheetId: number, cols: number) => ({ autoResizeDimensions: { dimensions: { sheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: cols } } })
  const freeze = (sheetId: number) => ({ updateSheetProperties: { properties: { sheetId, gridProperties: { frozenRowCount: 1 } }, fields: 'gridProperties.frozenRowCount' } })
  const hotRows = cardRows.filter((r) => r[1] === 'Yes').length
  const d = tab('Dashboard'), c = tab('Cards'), e = tab('Events')
  await call(token, `${API}/${id}:batchUpdate`, 'POST', {
    requests: [
      reset(d), reset(c), reset(e),
      { repeatCell: { range: { sheetId: d, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true, fontSize: 14 } } }, fields: 'userEnteredFormat.textFormat' } },
      head(d, 2, 3), fit(d, 3),
      head(c, 0, SHEET_COLUMNS.length + 1), freeze(c), fit(c, SHEET_COLUMNS.length + 1),
      ...(hotRows ? [{ repeatCell: { range: { sheetId: c, startRowIndex: 1, endRowIndex: 1 + hotRows }, cell: { userEnteredFormat: { backgroundColor: YELLOW } }, fields: 'userEnteredFormat.backgroundColor' } }] : []),
      head(e, 0, 11), freeze(e), fit(e, 11),
    ],
  })
  return `https://docs.google.com/spreadsheets/d/${id}/edit`
}
