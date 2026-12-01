import { useState, type FormEvent } from 'react'
import { useStore } from '../services/store'
import type { Profile } from '../services/types'

/** "Your intro": how you introduce yourself when you follow up with a lead. Set once, before the event. */
export default function IntroForm({ onSaved, submitLabel = 'Save my intro' }: { onSaved?: (p: Profile) => void; submitLabel?: string }) {
  const { profile, saveProfile, user } = useStore()
  const [f, setF] = useState<Profile>(() => profile ?? { name: user?.name ?? '', business: '', pitch: '', country: '91' })
  const set = (k: keyof Profile) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const clean: Profile = {
      name: f.name.trim().slice(0, 80),
      business: f.business.trim().slice(0, 120),
      pitch: f.pitch.trim().slice(0, 400),
      country: f.country.replace(/\D/g, '').slice(0, 4) || '91',
    }
    saveProfile(clean)
    onSaved?.(clean)
  }

  return (
    <form className="intro-form" onSubmit={submit}>
      <div className="field"><label htmlFor="i-name">Your name</label>
        <input id="i-name" required maxLength={80} value={f.name} onChange={set('name')} autoComplete="name" /></div>
      <div className="field"><label htmlFor="i-biz">Your business</label>
        <input id="i-biz" maxLength={120} value={f.business} onChange={set('business')} placeholder="e.g. Desniosense" /></div>
      <div className="field"><label htmlFor="i-pitch">What you do, in a line</label>
        <textarea id="i-pitch" rows={2} maxLength={400} value={f.pitch} onChange={set('pitch')}
          placeholder="e.g. We design custom caps and merch for startups and events." /></div>
      <div className="field"><label htmlFor="i-cc">Country code for local numbers</label>
        <input id="i-cc" inputMode="numeric" maxLength={4} value={f.country} onChange={set('country')} style={{ maxWidth: 120 }} /></div>
      <button className="btn btn-primary" type="submit">{submitLabel}</button>
    </form>
  )
}
