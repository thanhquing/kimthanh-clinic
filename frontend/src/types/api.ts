// API Types for Kimthanh Clinic Healthcare System

export interface LeadCreate {
  name: string;
  phone: string;
  email?: string;
  message?: string;
  source?: string;
}

export interface DashboardStats {
  totalPatients: number;
  totalDoctors: number;
  todayAppointments: number;
  monthlyRevenue: number;
  activePatients: number;
  pendingAppointments: number;
  totalRevenue: number;
  averageAge: number;
}

export interface User {
  id: string;
  username: string;
  email: string;
  role: 'admin' | 'doctor' | 'nurse' | 'receptionist' | 'staff';
  is_active: boolean;
  created_at: string;
  updated_at?: string;
}

export interface Patient {
  id: string;
  patient_id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: 'male' | 'female' | 'other';
  blood_group?: string;
  address: string;
  phone: string;
  email?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  emergency_contact_relationship?: string;
  insurance_provider?: string;
  insurance_number?: string;
  allergies?: string;
  medical_history?: string;
  created_at: string;
  updated_at?: string;
}

export interface MedicalRecord {
  id: string;
  patient_id: string;
  doctor_id: string;
  diagnosis: string;
  prescription_notes?: string;
  visit_date: string;
  chief_complaint?: string;
  treatment_plan?: string;
  notes?: string;
}

export interface Doctor {
  id: string;
  doctor_id: string;
  first_name: string;
  last_name: string;
  specialization: string;
  qualification: string;
  license_number: string;
  phone: string;
  email: string;
  address?: string;
  consultation_fee: number;
  is_active: boolean;
  created_at: string;
  updated_at?: string;
}

export interface DoctorCreate {
  first_name: string;
  last_name: string;
  specialization: string;
  qualification: string;
  license_number: string;
  phone: string;
  email: string;
  consultation_fee: number;
  address?: string;
}

export type DoctorUpdate = Partial<DoctorCreate>;

export interface Appointment {
  id: string;
  appointment_id: string;
  patient_id: string;
  doctor_id: string;
  scheduled_datetime: string;
  duration_minutes: number;
  reason: string;
  status: 'scheduled' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  notes?: string;
  created_by?: string;
  created_at: string;
  updated_at?: string;
  booking_channel?: string;
  is_paid?: boolean;
  queue_type?: string;
  queue_number?: string;
  check_in_time?: string;
  symptoms?: string;
}

export interface Bill {
  id: string;
  bill_id: string;
  patient_id: string;
  appointment_id?: string;
  bill_date: string;
  due_date: string;
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  total_amount: number;
  paid_amount: number;
  payment_status: 'pending' | 'paid' | 'partial' | 'cancelled';
  notes?: string;
  created_at: string;
  updated_at?: string;
  bill_items: BillItemResponse[];
}

export interface BillItemResponse {
  id: string;
  bill_id: string;
  item_name: string;
  description?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface BillItemCreate {
  item_name: string;
  description?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface Notification {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  message: string;
  timestamp: Date;
  read: boolean;
}

export interface SystemStatus {
  database: string;
  apiServer: string;
  storage: string;
  backup: string;
  responseTime: string;
  uptime: string;
  activeSessions: number;
  dataSync: string;
}

export interface RealTimeData {
  notifications: Notification[];
  systemStatus: SystemStatus;
}

export interface ChartData {
  label: string;
  value: number;
  color?: string;
}

export interface AnalyticsData {
  patientGrowth: ChartData[];
  revenueTrends: ChartData[];
  departmentDistribution: ChartData[];
  genderDistribution: ChartData[];
  ageGroupDistribution: ChartData[];
}

export interface PatientCreate {
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: 'male' | 'female' | 'other';
  address: string;
  phone: string;
  blood_group?: string;
  email?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  emergency_contact_relationship?: string;
  insurance_provider?: string;
  insurance_number?: string;
  allergies?: string;
  medical_history?: string;
}

export type PatientUpdate = Partial<PatientCreate>;


export interface BillCreate {
  patient_id: string;
  appointment_id?: string;
  bill_date: string;
  due_date: string;
  subtotal: number;
  tax_amount?: number;
  discount_amount?: number;
  total_amount: number;
  notes?: string;
  bill_items: BillItemCreate[];
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  price: number;
  supplier: string;
  status: 'in_stock' | 'low_stock' | 'out_of_stock';
  createdAt: Date;
  updatedAt: Date;
  current_quantity?: number;
  unit_price?: number;
}

// Filter Types
export interface PatientFilters {
  status?: string;
  doctor?: string;
  ageRange?: [number, number];
  gender?: string;
  bloodType?: string;
}

export interface AppointmentFilters {
  status?: string;
  doctor?: string;
  patient?: string;
  dateRange?: [Date, Date];
  type?: string;
}

export interface BillFilters {
  status?: string;
  patient?: string;
  dateRange?: [Date, Date];
  amountRange?: [number, number];
}

// Search Types
export interface SearchResult {
  type: 'patient' | 'doctor' | 'appointment' | 'bill';
  id: string;
  title: string;
  subtitle: string;
  data: any;
}

// Pagination Types
export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Error Types
export interface ApiError {
  message: string;
  code: string;
  details?: any;
}

// Response Types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiError;
  message?: string;
}

// Real-time Types
export interface RealTimeUpdate {
  type: 'patient' | 'appointment' | 'bill' | 'notification';
  action: 'create' | 'update' | 'delete';
  data: any;
  timestamp: Date;
}

// Dashboard Widget Types
export interface DashboardWidget {
  id: string;
  type: 'chart' | 'stats' | 'table' | 'list';
  title: string;
  data: any;
  config?: any;
}

export interface QueuePatient {
  appointment_id: string;
  patient_name: string;
  queue_number?: string;
  queue_type?: string;
  status: string;
  check_in_time?: string;
  gender?: string;
  date_of_birth?: string;
  blood_group?: string;
  allergies?: string;
  medical_history?: string;
  phone?: string;
  reason?: string;
  symptoms?: string;
}

export interface AppointmentCreate {
  patient_id: string;
  doctor_id: string;
  scheduled_datetime: string;
  duration_minutes?: number;
  reason: string;
  notes?: string;
}

export interface AppointmentUpdate {
  patient_id?: string;
  doctor_id?: string;
  scheduled_datetime?: string;
  duration_minutes?: number;
  reason?: string;
  status?: 'scheduled' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  notes?: string;
}

export interface BillUpdate {
  patient_id?: string;
  appointment_id?: string;
  bill_date?: string;
  due_date?: string;
  subtotal?: number;
  tax_amount?: number;
  discount_amount?: number;
  total_amount?: number;
  notes?: string;
}

export interface PatientSearchParams {
  search?: string;
  skip?: number;
  limit?: number;
}

export interface DoctorSearchParams {
  search?: string;
  skip?: number;
  limit?: number;
}

export interface AppointmentSearchParams {
  patient_id?: number;
  doctor_id?: number;
  status_filter?: string;
  start_date?: string;
  end_date?: string;
  skip?: number;
  limit?: number;
}

export interface BillSearchParams {
  patient_id?: number;
  status_filter?: string;
  start_date?: string;
  end_date?: string;
  skip?: number;
  limit?: number;
}

export interface InventorySearchParams {
  search?: string;
  category?: string;
  status?: string;
  skip?: number;
  limit?: number;
}

export interface InventoryCreate {
  name: string;
  category: string;
  quantity: number;
  unit: string;
  price: number;
  supplier?: string;
}

export type InventoryUpdate = Partial<InventoryCreate>;

export interface PublicBookingCreate {
  patient_phone: string;
  patient_first_name: string;
  patient_last_name: string;
  patient_dob: string;
  patient_gender: string;
  patient_address: string;
  existing_patient_id?: string;
  doctor_id: string;
  scheduled_date: string;
  scheduled_time: string;
  symptoms: string;
  payment_method: string;
}

export interface RecordCreate {
  patient_id: string;
  doctor_id: string;
  diagnosis: string;
  prescription_notes?: string;
  visit_date: string;
  chief_complaint?: string;
  treatment_plan?: string;
  notes?: string;
}