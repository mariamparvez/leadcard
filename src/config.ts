/** Pricing. Free plan: up to FREE_LEAD_LIMIT leads in total (deleting a lead frees a slot). */
export const FREE_LEAD_LIMIT = 20
/** The owner's own account gets a bigger free allowance. Also enforced in firestore.rules. */
export const OWNER_EMAIL = 'designwithmariam@gmail.com'
export const OWNER_LEAD_LIMIT = 1500
export const leadLimitFor = (email?: string | null) => (email?.toLowerCase() === OWNER_EMAIL ? OWNER_LEAD_LIMIT : FREE_LEAD_LIMIT)
export const PRO_PRICE = '₹5,999'
export const PRO_PERIOD = 'year'

/**
 * Razorpay payment link for LeadCard Pro.
 * Paste the link from Razorpay (Payment Links / Payment Pages) here.
 * Until it is set, the Pay button shows "Payments open soon".
 */
export const RAZORPAY_LINK = ''
export const ANDROID_APK = 'https://github.com/mariamparvez/leadcard/releases/latest/download/LeadCard.apk'

/** reCAPTCHA Enterprise site key for Firebase App Check (public, not a secret). Card reading needs it. */
export const RECAPTCHA_SITE_KEY = '6LcOBzouAAAAAMplz5zrTEMjpn8hzuN__B8pard-'
