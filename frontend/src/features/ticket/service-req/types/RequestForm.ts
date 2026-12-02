/** The ICT Form A data contract. */
export interface RequestForm {
  isrfNo: string
  office: string
  contactNumber: string
  name: string
  date: string
  tagNumber: string
  requestDetails: string
  withPowerCord: '' | 'yes' | 'no'
  level: '' | '1' | '2' | '3'
  serviceType: string
  category: string
  equipment: string
  diagnosis: string
  action: string
  accomplishedAt: string
  resolved: boolean
  partsReplacement: boolean
  partsSpecify: string
  underWarranty: boolean
  disposal: boolean
  others: boolean
  techName: string
  techSignature: string
  releasedDate: string
  releasedBy: string
}

export type SetField = <K extends keyof RequestForm>(key: K, value: RequestForm[K]) => void

export const emptyForm: RequestForm = {
  isrfNo: '',
  office: '',
  contactNumber: '',
  name: '',
  date: '',
  tagNumber: '',
  requestDetails: '',
  withPowerCord: '',
  level: '',
  serviceType: '',
  category: '',
  equipment: '',
  diagnosis: '',
  action: '',
  accomplishedAt: '',
  resolved: false,
  partsReplacement: false,
  partsSpecify: '',
  underWarranty: false,
  disposal: false,
  others: false,
  techName: '',
  techSignature: '',
  releasedDate: '',
  releasedBy: '',
}
