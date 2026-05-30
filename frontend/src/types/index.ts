/**
 * Re-exports all backend-generated types from schema.d.ts.
 *
 * schema.d.ts is auto-generated — never edit it by hand.
 * Run `npm run gen:types` (with backend running) to regenerate.
 *
 * Import from here, not from schema.d.ts directly:
 *   import type { Patient, PatientCreate } from '@/types'
 */

import type { components, operations } from './schema.d'

// ── Entities ────────────────────────────────────────────────────────────────
export type Patient = components['schemas']['Patient']
export type Doctor = components['schemas']['Doctor']
export type Appointment = components['schemas']['Appointment']
export type Bill = components['schemas']['Bill']
export type BillItem = components['schemas']['BillItem']
export type Payment = components['schemas']['Payment']
export type MedicalRecord = components['schemas']['MedicalRecord']
// User: extend the generated type with doctor_id (added in TASK-UI-08, schema.d.ts regen pending).
export type User = components['schemas']['User'] & {
  doctor_id?: number | null
}
export type DashboardStats = components['schemas']['DashboardStats']

// ── Create / Update payloads ─────────────────────────────────────────────────
export type PatientCreate = components['schemas']['PatientCreate']
export type PatientUpdate = components['schemas']['PatientUpdate']
export type DoctorCreate = components['schemas']['DoctorCreate']
export type DoctorUpdate = components['schemas']['DoctorUpdate']
export type AppointmentCreate = components['schemas']['AppointmentCreate']
export type AppointmentUpdate = components['schemas']['AppointmentUpdate']
export type BillCreate = components['schemas']['BillCreate']
export type BillItemCreate = components['schemas']['BillItemCreate']
export type BillUpdate = components['schemas']['BillUpdate']
export type PaymentCreate = components['schemas']['PaymentCreate']
export type MedicalRecordCreate = components['schemas']['MedicalRecordCreate']
export type UserCreate = components['schemas']['UserCreate']
export type UserUpdate = components['schemas']['UserUpdate']

// ── Auth ─────────────────────────────────────────────────────────────────────
export type Token = components['schemas']['Token']
export type ChangePasswordRequest = components['schemas']['ChangePasswordRequest']
export type AdminResetPasswordRequest = components['schemas']['AdminResetPasswordRequest']
export type PasswordResetRequest = components['schemas']['PasswordResetRequest']
export type PasswordResetConfirmRequest = components['schemas']['PasswordResetConfirmRequest']

// ── Enums ────────────────────────────────────────────────────────────────────
export type AppointmentStatusEnum = components['schemas']['AppointmentStatusEnum']
export type PaymentStatusEnum = components['schemas']['PaymentStatusEnum']
export type GenderEnum = components['schemas']['GenderEnum']

// ── Public booking ───────────────────────────────────────────────────────────
export type PublicBookingCreate = components['schemas']['PublicBookingCreate']
export type PublicDoctorResponse = components['schemas']['PublicDoctorResponse']

// PaymentIntentResponse is not yet in schema.d.ts (schema regeneration pending)
export interface PaymentIntentResponse {
  intent_id: string
  appointment_id: string
  amount: number
  bank_id: string
  account_number: string
  account_name: string
  memo: string
  status: 'pending' | 'paid' | 'expired' | 'cancelled'
  vietqr_url: string
  expires_at: string
}

// Override PublicBookingResponse to include payment_intent
export interface PublicBookingResponse {
  success: boolean
  booking_id: string
  queue_number: string
  queue_type: string
  doctor_name: string
  scheduled_datetime: string
  consultation_fee: number
  is_paid: boolean
  qr_code_base64: string
  payment_intent?: PaymentIntentResponse | null
}

// Public appointment lookup (non-PHI) — used for share link / page refresh
export interface AppointmentLookupResponse {
  booking_id: string
  queue_number: string
  queue_type: string
  doctor_name: string
  scheduled_datetime: string
  consultation_fee: number
  is_paid: boolean
  payment_intent?: PaymentIntentResponse | null
}
export type TimeSlot = components['schemas']['TimeSlot']
export type AvailableSlotsResponse = components['schemas']['AvailableSlotsResponse']
export type PatientLookupRequest = components['schemas']['PatientLookupRequest']
export type PatientLookupResponse = components['schemas']['PatientLookupResponse']

// ── Leads ────────────────────────────────────────────────────────────────────
export type LeadCreate = components['schemas']['LeadCreate']
export type LeadResponse = components['schemas']['LeadResponse']

// ── Audit logs (admin) ───────────────────────────────────────────────────────
// Not in schema.d.ts — define manually
export interface AuditLog {
  id: number
  user_id: number | null
  action: string         // 'create' | 'update' | 'delete' | 'login' | 'logout' | ...
  table_name: string
  record_id: number
  old_values?: string | null
  new_values?: string | null
  ip_address?: string | null
  user_agent?: string | null
  created_at: string
}

// ── Queue ────────────────────────────────────────────────────────────────────
// QueuePatientBase: extended with appointment_pk / patient_pk for TASK-UI-08.
// schema.d.ts regen pending — once regenerated, drop the override.
export type QueuePatientBase = components['schemas']['QueuePatientBase'] & {
  appointment_pk?: number | null
  patient_pk?: number | null
}
export interface RoomDisplayResponse {
  doctor_name: string
  current_patient: QueuePatientBase | null
  waiting_patients: QueuePatientBase[]
}
export type CallNextRequest = components['schemas']['CallNextRequest']
export type NoShowRequest = components['schemas']['NoShowRequest']

// ── API envelope ──────────────────────────────────────────────────────────────
// StandardResponse[T] as returned by all backend endpoints
export interface StandardResponse<T> {
  success: boolean
  data: T | null
  error_code: number | null
  message: string | null
}

// ── Search / filter params (frontend-only, not generated) ───────────────────
export interface PatientSearchParams {
  skip?: number
  limit?: number
  search?: string
  gender?: string
  min_age?: number
  max_age?: number
}

export interface DoctorSearchParams {
  skip?: number
  limit?: number
  search?: string
}

export interface AppointmentSearchParams {
  skip?: number
  limit?: number
  patient_id?: number
  doctor_id?: number
  status_filter?: string
  start_date?: string
  end_date?: string
}

export interface BillSearchParams {
  skip?: number
  limit?: number
  patient_id?: number
  status_filter?: string
  start_date?: string
  end_date?: string
}

export interface InventorySearchParams {
  skip?: number
  limit?: number
  search?: string
}

export interface InventoryCreate {
  name: string
  description?: string
  quantity: number
  unit: string
  unit_price: number
  category?: string
}

export interface InventoryUpdate {
  name?: string
  description?: string
  quantity?: number
  unit?: string
  unit_price?: number
  category?: string
}

export interface RecordCreate {
  patient_id: number
  doctor_id: number
  visit_date: string
  chief_complaint?: string
  diagnosis: string                  // BE: required (Field min_length=1)
  treatment_plan?: string
  prescription_notes?: string        // matches BE schema field name
  notes?: string
}
