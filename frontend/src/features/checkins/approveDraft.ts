/**
 * What the caretaker entered in the approve-check-in sheet, kept per check-in request on this phone. Saved when a
 * discount is requested, so that after the owner decides (minutes or hours later, maybe after the app restarted)
 * the sheet opens with the same bed, rent, dates and charges instead of empty. Cleared once the check-in is approved.
 */
export interface ApproveDraft {
  bedId: string
  stayType: 'monthly' | 'short_term'
  rent: string
  deposit: string
  maintenance: string
  checkIn: string
  checkout: string
}

const key = (requestId: string) => `pgcrm_approve_draft_${requestId}`

export function loadApproveDraft(requestId: string): ApproveDraft | null {
  try {
    const raw = window.localStorage.getItem(key(requestId))
    if (!raw) return null
    const d = JSON.parse(raw) as Partial<ApproveDraft>
    return typeof d.bedId === 'string' && typeof d.rent === 'string' ? (d as ApproveDraft) : null
  } catch {
    return null
  }
}

export function saveApproveDraft(requestId: string, draft: ApproveDraft): void {
  try {
    window.localStorage.setItem(key(requestId), JSON.stringify(draft))
  } catch {
    // storage blocked: the sheet just opens empty next time
  }
}

export function clearApproveDraft(requestId: string): void {
  try {
    window.localStorage.removeItem(key(requestId))
  } catch {
    // nothing stored
  }
}
