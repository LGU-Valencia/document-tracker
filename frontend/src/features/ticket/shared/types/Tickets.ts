export type Role = 'general_admin' | 'section_supervisor' | 'it_technician'

export const ROLE_LABELS: Record<Role, string> = {
  general_admin: 'General Administrator',
  section_supervisor: 'Section Supervisor',
  it_technician: 'IT Technician',
}

export interface StaffUser {
  id: string
  username: string
  fullName: string
  role: Role
  sectionId: string | null
  sectionName: string | null
  mustChangePassword?: boolean
  isActive?: boolean
}

export interface Section {
  id: string
  name: string
}

/** Shared status labels (single source of truth used by staff and requester views). */
export { SR_STATUS_LABELS, BR_STATUS_LABELS } from '@/features/ticketing/workflow'

export interface ServiceTicket {
  id: string
  ticketNo: string
  status: string
  office: string | null
  name: string | null
  contactNumber: string | null
  date: string | null
  tagNumber: string | null
  requestDetails: string | null
  withPowerCord: string | null
  level: string | null
  serviceType: string | null
  category: string | null
  equipment: string | null
  diagnosis: string | null
  action: string | null
  remarks: string | null
  resolved: boolean
  techName: string | null
  sectionId: string | null
  sectionName: string | null
  technicianId: string | null
  technicianName: string | null
  rejectReason: string | null
  rejectedBy: string | null
  createdAt: string
  acceptedAt: string | null
  acceptedBy: string | null
  assignedAt: string | null
  assignedBy: string | null
  startedAt: string | null
  accomplishedAt: string | null
  receivedAt: string | null
  receivedBy: string | null
}

export interface SlipRecord {
  equipmentTypes: string[]
  otherSpecify: string | null
  tagNumber: string | null
  serialNumber: string | null
  brand: string | null
  model: string | null
  parNumber: string | null
  parAssignedTo: string | null
  amount: string | null
  borrowedBy: string | null
  returnedBy: string | null
  returnedDate: string | null
}

export interface BorrowRequestRow {
  id: string
  refNo: string
  status: string
  office: string
  name: string
  contactNumber: string | null
  equipmentRequested: string
  activity: string
  activityDate: string | null
  returnDate: string | null
  purpose: string | null
  reviewedBy: string | null
  reviewedAt: string | null
  rejectReason: string | null
  releasedBy: string | null
  releasedAt: string | null
  returnedAt: string | null
  clientSignedBy: string | null
  clientSignedAt: string | null
  receivedBy: string | null
  completedAt: string | null
  createdAt: string
  slip: SlipRecord | null
}

/** What the public Track page receives. */
export interface TrackResult {
  kind: 'service-request' | 'borrow-slip'
  refNo: string
  status: string
  office: string
  name: string
  summary: string | null
  activity?: string | null
  activityDate?: string | null
  purpose?: string | null
  rejectReason: string | null
  remarks?: string | null
  handledBy?: string | null
  section?: string | null
  times: Record<string, string | null>
  resolution?: { waitingMinutes: number | null; workingMinutes: number | null; totalMinutes: number | null }
}
