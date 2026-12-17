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

/** Service Request Form flow. */
export const SR_STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  assigned: 'Assigned',
  in_progress: 'In progress',
  completed: 'Completed',
  received: 'Client received',
  rejected: 'Rejected',
}

/** Borrow Slip flow. */
export const BR_STATUS_LABELS: Record<string, string> = {
  pending: 'Pending review',
  accepted: 'Accepted',
  slip_submitted: 'Slip filled out',
  released: 'Item released',
  returned: 'Item returned',
  client_signed: 'Client signed',
  completed: 'Completed',
  rejected: 'Rejected',
}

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
