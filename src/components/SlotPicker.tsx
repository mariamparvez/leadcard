const pad = (n: number) => String(n).padStart(2, '0')
export function toLocal(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function at(daysAhead: number, hour: number) {
  const d = new Date(); d.setDate(d.getDate() + daysAhead); d.setHours(hour, 0, 0, 0)
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1)
  return d
}
export const defaultSlot = () => toLocal(at(1, 11))
function quickSlots() {
  const label = (d: Date) => `${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${d.toLocaleTimeString('en-US', { hour: 'numeric' }).toLowerCase().replace(' ', '')}`
  return [at(1, 11), at(1, 16), at(2, 11), at(2, 16)].map((d) => ({ label: label(d), value: toLocal(d) }))
}

/** Quick times plus a date-and-time picker. Empty value = no meeting. */
export default function SlotPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="fu-picker">
      <div className="fu-chips" role="group" aria-label="Quick times">
        {quickSlots().map((q) => (
          <button type="button" key={q.label} className={`fu-chip${value === q.value ? ' on' : ''}`} aria-pressed={value === q.value} onClick={() => onChange(q.value)}>{q.label}</button>
        ))}
        <button type="button" className={`fu-chip${!value ? ' on' : ''}`} aria-pressed={!value} onClick={() => onChange('')}>No meeting</button>
      </div>
      <input aria-label="Meeting date and time" type="datetime-local" value={value} min={toLocal(new Date())} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}
