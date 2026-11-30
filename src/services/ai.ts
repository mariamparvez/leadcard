import { getAI, getGenerativeModel, GoogleAIBackend, Schema } from 'firebase/ai'
import { app, firebaseReady } from './firebase'
import type { LeadFields } from './types'

const SAMPLES: LeadFields[] = [
  { name: 'Karthik Raman', company: 'Northwind Logistics', role: 'Head of Partnerships', phone: '+91 98400 21734', email: 'karthik@northwind.in', website: 'northwind.in' },
  { name: 'Ananya Iyer', company: 'Brightpath Health', role: 'Product Director', phone: '+91 99620 55108', email: 'ananya.iyer@brightpath.co', website: 'brightpath.co' },
]

const schema = Schema.object({
  properties: {
    name: Schema.string(), company: Schema.string(), role: Schema.string(),
    phone: Schema.string(), email: Schema.string(), website: Schema.string(),
  },
})

function part(dataUrl: string) {
  const [meta, data] = dataUrl.split(',')
  return { type: 'inlineData' as const, inlineData: { mimeType: meta.match(/data:(.*?);/)?.[1] ?? 'image/jpeg', data } }
}

/**
 * Reads business card photos with Gemini through Firebase AI Logic.
 * Needs "AI Logic" enabled in the Firebase console (Gemini Developer API).
 */
export async function extractCard(front?: string, back?: string): Promise<LeadFields> {
  if (!firebaseReady || !app || !front) {
    await new Promise((r) => setTimeout(r, 1400))
    return SAMPLES[Math.floor(Math.random() * SAMPLES.length)]
  }
  const ai = getAI(app, { backend: new GoogleAIBackend() })
  const model = getGenerativeModel(ai, {
    model: 'gemini-2.5-flash',
    generationConfig: { responseMimeType: 'application/json', responseSchema: schema },
  })
  const prompt =
    'These are photos of the front and back of one business card. Extract the person\'s contact details. ' +
    'Use an empty string for anything not printed on the card. Keep the phone number with its country code if shown. ' +
    'For website, give the bare domain without https://.'
  const images = [front, back].filter(Boolean).map((d) => part(d!))
  const res = await model.generateContent([prompt, ...images])
  const out = JSON.parse(res.response.text()) as Partial<LeadFields>
  return {
    name: out.name ?? '', company: out.company ?? '', role: out.role ?? '',
    phone: out.phone ?? '', email: out.email ?? '', website: out.website ?? '',
  }
}
