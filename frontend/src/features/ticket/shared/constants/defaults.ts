export const FORM_STORAGE_KEY = 'ict-service-request-form'

/** Used only when the API cannot supply categories. */
export const DEFAULT_CATEGORIES = ['Hardware', 'Software', 'Web']

export const SLIP_STORAGE_KEY = 'itsd-borrow-slip'

export const LETTER_STORAGE_KEY = 'itsd-borrow-request-letter'

/** Printed under "Recommending Approval" on the Borrow Slip. */
export const SLIP_APPROVER = { name: 'ERLINDA B. SANDIG, MPSM', title: 'ITSD Division Head' }

/** Set by the Track page so the Borrow Slip form opens with the accepted reference number filled in. */
export const PENDING_REF_KEY = 'itsd-pending-ref'
