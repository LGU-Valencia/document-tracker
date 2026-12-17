/**
 * Privacy Notice shown before a client logs in with email.
 * Prepared with reference to the Data Privacy Act of 2012 (RA 10173).
 * IMPORTANT: the City Government's Data Protection Officer must review and approve this wording
 * and replace the placeholder contact below before the system goes live.
 */
export const DPO_CONTACT = '[Data Protection Officer, City Government of Valencia – insert office email / phone]'

export const PRIVACY_NOTICE = {
  title: 'Privacy Notice',
  items: [
    'What we collect: your name, office/contact details, email address and the details of your request or borrow slip.',
    'Why: to verify your email, process and track your request, contact you about it, and keep service records of the ITSD.',
    'Who sees it: authorized ITSD personnel of the City Government of Valencia only. Your data is not sold or shared with outside parties.',
    "How long: kept only as long as needed for service records, then handled according to the City Government's records retention rules.",
    'Your rights: you may ask to access, correct or request deletion of your personal data, and to file a complaint with the National Privacy Commission.',
  ],
} as const
