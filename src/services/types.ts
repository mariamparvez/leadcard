export interface User {
  uid: string
  name: string
  email: string
  photoURL?: string
}

export interface LeadEvent {
  id: string
  name: string
  venue: string
  date: string // YYYY-MM-DD
  start: string // HH:mm
  end: string // HH:mm
  sheetUrl?: string
  sentToSheetAt?: number
}

export interface Lead {
  id: string
  eventId: string
  name: string
  company: string
  role: string
  phone: string
  email: string
  website: string
  notes: string
  priority: boolean
  called: boolean
  selfie?: string // data URL now, Firebase Storage URL later
  cardFront?: string
  cardBack?: string
  createdAt: number
  followedUpAt?: number
  /** When the follow-up email was sent (0 = not sent). */
  emailedAt?: number
  /** When the WhatsApp message was sent (0 = not sent). */
  whatsappedAt?: number
  /** Google Meet booked from the follow-up. */
  meetAt?: number
  meetLink?: string
  meetId?: string
  /** When the card was moved to Trash. Missing or 0 = not in Trash. */
  deletedAt?: number
}

/** How the user introduces themselves in follow-up messages. Set up once, before the event. */
export interface Profile {
  name: string
  business: string
  pitch: string
  country: string // dialling code for numbers printed without one, e.g. 91
}

export type LeadFields = Pick<Lead, 'name' | 'company' | 'role' | 'phone' | 'email' | 'website'>
