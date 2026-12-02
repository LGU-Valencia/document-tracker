/** Equipment types printed on the Borrow Slip, in print order (left column, then right column). */
export const EQUIPMENT_TYPES = [
  { key: 'systemUnit', label: 'System Unit' },
  { key: 'monitor', label: 'Monitor' },
  { key: 'laptop', label: 'Laptop' },
  { key: 'allInOne', label: 'All-in-One Computer' },
  { key: 'printer', label: 'Printer' },
  { key: 'projector', label: 'Projector' },
  { key: 'accessories', label: 'Accessories' },
  { key: 'other', label: 'Other' },
] as const

export type EquipmentKey = (typeof EQUIPMENT_TYPES)[number]['key']

/** The ITSD Borrow Slip data contract. */
export interface BorrowSlip {
  refNo: string
  office: string
  name: string
  date: string
  equipmentTypes: EquipmentKey[]
  otherSpecify: string
  tagNumber: string
  serialNumber: string
  brand: string
  model: string
  parNumber: string
  parAssignedTo: string
  amount: string
  activity: string
  activityDate: string
  purpose: string
  borrowedBy: string
  returnedBy: string
  returnedDate: string
}

export type SetSlipField = <K extends keyof BorrowSlip>(key: K, value: BorrowSlip[K]) => void

export const emptySlip: BorrowSlip = {
  refNo: '',
  office: '',
  name: '',
  date: '',
  equipmentTypes: [],
  otherSpecify: '',
  tagNumber: '',
  serialNumber: '',
  brand: '',
  model: '',
  parNumber: '',
  parAssignedTo: '',
  amount: '',
  activity: '',
  activityDate: '',
  purpose: '',
  borrowedBy: '',
  returnedBy: '',
  returnedDate: '',
}
