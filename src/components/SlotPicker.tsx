import { memo, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const pad = (n: number) => String(n).padStart(2, '0')
export function toLocal(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Next weekday at 11 am. */
export function defaultSlot() {
  const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(11, 0, 0, 0)
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1)
  return toLocal(d)
}

const LAST_SLOT_H = 19.5 // 7:30 pm
const label = (h: number, m: number) => `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}`

/** 9:00 am to 7:30 pm, every 30 minutes. Times already gone today are left out. */
function slotsFor(day: Date) {
  const now = Date.now() + 15 * 60_000
  const out: { label: string; value: string }[] = []
  const base = `${dayKey(day)}T`
  for (let h = 9; h < 20; h++) {
    for (const m of [0, 30]) {
      const t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m).getTime()
      if (t < now) continue
      out.push({ label: label(h, m), value: `${base}${pad(h)}:${pad(m)}` })
    }
  }
  return out
}

/** Cheap check used for every day in the grid: is any slot left on this day? */
function hasSlots(day: Date) {
  const last = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(LAST_SLOT_H), 30).getTime()
  return last >= Date.now() + 15 * 60_000
}

const WEEK = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

/** A month calendar, then the time slots for the picked day. Empty value = no meeting. */
function SlotPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const picked = value ? new Date(value) : null
  const [month, setMonth] = useState(() => {
    const d = picked ?? new Date(); return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [day, setDay] = useState<Date>(() => {
    const d = picked ? new Date(picked) : new Date(defaultSlot()); d.setHours(0, 0, 0, 0); return d
  })

  const cells = useMemo(() => {
    const first = new Date(month)
    const lead = (first.getDay() + 6) % 7 // Monday first
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
    return [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))]
  }, [month])

  const slots = useMemo(() => slotsFor(day), [day])
  const monthTitle = useMemo(() => month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), [month])
  const dayTitle = useMemo(() => day.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), [day])
  const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1)
  const maxMonth = new Date(today.getFullYear(), today.getMonth() + 6, 1)

  const pickDay = (d: Date) => {
    setDay(d)
    // Keep the same time on the new day if it's free, otherwise the first free slot.
    const time = picked ? `${pad(picked.getHours())}:${pad(picked.getMinutes())}` : '11:00'
    const s = slotsFor(d)
    const same = s.find((x) => x.value.endsWith(time))
    onChange((same ?? s[0])?.value ?? '')
  }

  return (
    <div className="cal">
      <div className="cal-head">
        <button type="button" className="cal-nav" aria-label="Previous month" disabled={month <= thisMonth}
          onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={18} /></button>
        <b>{monthTitle}</b>
        <button type="button" className="cal-nav" aria-label="Next month" disabled={month >= maxMonth}
          onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={18} /></button>
      </div>
      <div className="cal-grid" role="grid" aria-label="Pick a date">
        {WEEK.map((w) => <span key={w} className="cal-dow" aria-hidden>{w}</span>)}
        {cells.map((d, i) => d ? (
          <button type="button" key={i} role="gridcell"
            className={`cal-day${dayKey(d) === dayKey(day) ? ' on' : ''}${dayKey(d) === dayKey(today) ? ' today' : ''}`}
            disabled={d < today || !hasSlots(d)}
            aria-pressed={dayKey(d) === dayKey(day)}
            aria-label={`${d.getDate()} ${monthTitle}`}
            onClick={() => pickDay(d)}>{d.getDate()}</button>
        ) : <span key={i} />)}
      </div>

      <div className="cal-times-label">{dayTitle}</div>
      {slots.length ? (
        <div className="cal-times" role="group" aria-label="Pick a time">
          {slots.map((s) => (
            <button type="button" key={s.value} className={`cal-time${value === s.value ? ' on' : ''}`} aria-pressed={value === s.value} onClick={() => onChange(s.value)}>{s.label}</button>
          ))}
        </div>
      ) : <p className="fu-note">No times left on this day. Pick another date.</p>}

      <button type="button" className={`cal-none${!value ? ' on' : ''}`} aria-pressed={!value} onClick={() => onChange('')}>
        {value ? 'No meeting for now' : 'No meeting picked'}
      </button>
    </div>
  )
}

/** Only re-draws when the picked time changes, not on every keystroke in the form around it. */
export default memo(SlotPicker)
