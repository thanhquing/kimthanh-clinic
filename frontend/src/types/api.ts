/**
 * Backward-compatibility shim.
 * All backend-matched types now live in @/types (generated from OpenAPI).
 * Import from '@/types' in new code.
 */
export type {
  Patient,
  PatientCreate,
  PatientUpdate,
  PatientSearchParams,
  Doctor,
  DoctorCreate,
  DoctorUpdate,
  DoctorSearchParams,
  Appointment,
  AppointmentCreate,
  AppointmentUpdate,
  AppointmentSearchParams,
  AppointmentStatusEnum,
  Bill,
  BillCreate,
  BillUpdate,
  BillSearchParams,
  BillItem,
  BillItemCreate,
  Payment,
  PaymentCreate,
  MedicalRecord,
  MedicalRecordCreate,
  User,
  DashboardStats,
  PublicBookingCreate,
  PublicBookingResponse,
  PublicDoctorResponse,
  PatientLookupResponse,
  AvailableSlotsResponse,
  QueuePatientBase,
  RoomDisplayResponse,
  LeadCreate,
  LeadResponse,
  InventoryCreate,
  InventoryUpdate,
  InventorySearchParams,
  RecordCreate,
  StandardResponse,
} from '@/types'

// ── UI-only types (no backend equivalent) ────────────────────────────────────

export interface Notification {
  id: string
  type: 'success' | 'warning' | 'error' | 'info'
  title: string
  message: string
  timestamp: Date
  read: boolean
}

export interface SystemStatus {
  database: string
  apiServer: string
  storage: string
  backup: string
  responseTime: string
  uptime: string
  activeSessions: number
  dataSync: string
}

export interface RealTimeData {
  notifications: Notification[]
  systemStatus: SystemStatus
}

export interface ChartData {
  label: string
  value: number
  color?: string
}

export interface AnalyticsData {
  patientGrowth: ChartData[]
  revenueTrends: ChartData[]
  departmentDistribution: ChartData[]
  genderDistribution: ChartData[]
  ageGroupDistribution: ChartData[]
}

// Re-exported from @/types (sourced from schema.d.ts). The legacy hand-written
// shape with `quantity`/`price`/`supplier` is gone — use `InventoryItemWithStock`
// for list rows that need computed qty_total, or `InventoryItem` for the base.
export type { InventoryItem, InventoryItemWithStock } from '@/types'

export interface PatientFilters {
  status?: string
  doctor?: string
  ageRange?: [number, number]
  gender?: string
  bloodType?: string
}

export interface AppointmentFilters {
  status?: string
  doctor?: string
  patient?: string
  dateRange?: [Date, Date]
  type?: string
}

export interface BillFilters {
  status?: string
  patient?: string
  dateRange?: [Date, Date]
  amountRange?: [number, number]
}

export interface SearchResult {
  type: 'patient' | 'doctor' | 'appointment' | 'bill'
  id: string
  title: string
  subtitle: string
  data: unknown
}

export interface PaginationParams {
  page: number
  limit: number
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface RealTimeUpdate {
  type: 'patient' | 'appointment' | 'bill' | 'notification'
  action: 'create' | 'update' | 'delete'
  data: unknown
  timestamp: Date
}

export interface DashboardWidget {
  id: string
  type: 'chart' | 'stats' | 'table' | 'list'
  title: string
  data: unknown
  config?: unknown
}

// QueuePatient alias — maps to generated QueuePatientBase
// queue_number/queue_type can be null from backend; treat as optional string
export type QueuePatient = {
  appointment_id: string
  patient_name: string
  queue_number?: string | null
  queue_type?: string | null
  status: string
  check_in_time?: string | null
  gender?: string | null
  date_of_birth?: string | null
  blood_group?: string | null
  allergies?: string | null
  medical_history?: string | null
  phone?: string | null
  reason?: string | null
  symptoms?: string | null
}

// BillItemResponse alias
export type BillItemResponse = {
  id: number
  bill_id: number
  item_name: string
  description?: string | null
  quantity: number
  unit_price: number
  total_price: number
}
