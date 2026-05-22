// API Types for Kimthanh Clinic Healthcare System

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
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Patient {
  id: string;
  name: string;
  email: string;
  phone: string;
  age: number;
  gender: 'male' | 'female' | 'other';
  bloodType: string;
  lastVisit: Date;
  status: 'active' | 'inactive' | 'pending';
  doctor: string;
  nextAppointment?: Date;
  address: string;
  emergencyContact: string;
  emergencyPhone: string;
  allergies: string[] | string;
  medications: string[];
  insurance: string;
  insuranceNumber: string;
  patient_id?: string;
  first_name?: string;
  last_name?: string;
  date_of_birth?: string | Date;
  blood_group?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  emergency_contact_relationship?: string;
  insurance_provider?: string;
  insurance_number?: string;
  medical_history?: string;
}

export interface MedicalRecord {
  id: string | number;
  patient_id: string | number;
  doctor_id: string | number;
  diagnosis: string;
  prescription_notes?: string;
  visit_date: string;
  chief_complaint?: string;
  treatment_plan?: string;
  notes?: string;
}

export interface Doctor {
  id: string;
  email: string;
  phone: string;
  specialization: string;
  department: string;
  status: 'active' | 'inactive' | 'on_leave';
  experience: number;
  education: string;
  license: string;
  schedule: string;
  patients: number;
  first_name?: string;
  last_name?: string;
  qualification?: string;
  license_number?: string;
  consultation_fee?: number;
  is_active?: boolean;
  address?: string;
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
  is_active: boolean;
}

export type DoctorUpdate = Partial<DoctorCreate>;

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  date: Date;
  time: string;
  type: 'consultation' | 'examination' | 'surgery' | 'follow_up' | 'emergency';
  status: 'scheduled' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
  notes: string;
  duration: number;
  appointment_id?: string;
  patient_id?: number | string;
  doctor_id?: number | string;
  scheduled_datetime?: string | Date;
  duration_minutes?: number;
  reason?: string;
  booking_channel?: string;
  is_paid?: boolean;
  queue_type?: string;
  queue_number?: string;
  check_in_time?: string | Date;
  symptoms?: string;
}

export interface Bill {
  id: string;
  patientId: string;
  patientName: string;
  amount: number;
  status: 'pending' | 'paid' | 'overdue' | 'cancelled';
  date: Date;
  dueDate: Date;
  description: string;
  insuranceCoverage: number;
  patientResponsibility: number;
  patient_id?: number | string;
  appointment_id?: number;
  bill_date?: string | Date;
  due_date?: string | Date;
  subtotal?: number;
  tax_amount?: number;
  discount_amount?: number;
  total_amount?: number;
  notes?: string;
  bill_items?: any[];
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

// Form Types
export interface PatientFormData {
  name: string;
  email: string;
  phone: string;
  age: number;
  gender: 'male' | 'female' | 'other';
  bloodType: string;
  address: string;
  emergencyContact: string;
  emergencyPhone: string;
  allergies: string[];
  medications: string[];
  insurance: string;
  insuranceNumber: string;
  doctor: string;
}

export interface PatientCreate {
  first_name: string;
  last_name: string;
  date_of_birth: string | Date;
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

export interface DoctorFormData {
  name: string;
  email: string;
  phone: string;
  specialization: string;
  department: string;
  experience: number;
  education: string;
  license: string;
  schedule: string;
}

export interface AppointmentFormData {
  patientId: string;
  doctorId: string;
  date: Date;
  time: string;
  type: 'consultation' | 'examination' | 'surgery' | 'follow_up' | 'emergency';
  notes: string;
  duration: number;
}

export interface BillFormData {
  patientId: string;
  amount: number;
  description: string;
  insuranceCoverage: number;
  dueDate: Date;
}

export interface BillCreate {
  patientId: string;
  patientName: string;
  amount: number;
  description: string;
  dueDate: Date;
  patient_id?: number | string;
  appointment_id?: number;
  bill_date?: string;
  due_date?: string;
  subtotal?: number;
  tax_amount?: number;
  discount_amount?: number;
  total_amount?: number;
  notes?: string;
  bill_items?: any[];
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
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  date: Date;
  time: string;
  type: 'consultation' | 'examination' | 'surgery' | 'follow_up' | 'emergency';
  notes: string;
  duration: number;
  patient_id?: number | string;
  doctor_id?: number | string;
  scheduled_datetime?: string;
  duration_minutes?: number;
  reason?: string;
}

export interface AppointmentUpdate {
  id: string;
  patientId?: string;
  patientName?: string;
  doctorId?: string;
  doctorName?: string;
  date?: Date;
  time?: string;
  type?: 'consultation' | 'examination' | 'surgery' | 'follow_up' | 'emergency';
  status?: 'scheduled' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
  notes?: string;
  duration?: number;
  patient_id?: number | string;
  doctor_id?: number | string;
  scheduled_datetime?: string;
  duration_minutes?: number;
  reason?: string;
}

export interface BillUpdate {
  id: string;
  patientId?: string;
  patientName?: string;
  amount?: number;
  status?: 'pending' | 'paid' | 'overdue' | 'cancelled';
  date?: Date;
  dueDate?: Date;
  description?: string;
  insuranceCoverage?: number;
  patientResponsibility?: number;
  patient_id?: number | string;
  appointment_id?: number;
  bill_date?: string;
  due_date?: string;
  subtotal?: number;
  tax_amount?: number;
  discount_amount?: number;
  total_amount?: number;
  notes?: string;
  bill_items?: any[];
}

export interface PatientSearchParams {
  search?: string;
  skip?: number;
  limit?: number;
} 