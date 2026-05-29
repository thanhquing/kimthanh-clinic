import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios'
import type {
  PatientCreate,
  PatientUpdate,
  PatientSearchParams,
  DoctorCreate,
  DoctorUpdate,
  DoctorSearchParams,
  AppointmentCreate,
  AppointmentUpdate,
  AppointmentSearchParams,
  BillCreate,
  BillUpdate,
  BillSearchParams,
  InventoryCreate,
  InventoryUpdate,
  InventorySearchParams,
  PublicBookingCreate,
  RecordCreate,
  LeadCreate,
} from '@/types/api'

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add auth token to requests
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('access_token')
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`
      }
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Handle 401 responses — skip redirect for auth endpoints (login failure should surface to the caller)
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthEndpoint = error.config?.url?.startsWith('/auth/login') || error.config?.url?.startsWith('/auth/token')
    if (error.response?.status === 401 && typeof window !== 'undefined' && !isAuthEndpoint) {
      localStorage.clear()
      window.location.href = '/auth/login'
    }
    return Promise.reject(error)
  }
)

// Auth API
export const authAPI = {
  login: (data: { username: string; password: string }) => {
    // Backend uses OAuth2PasswordRequestForm which requires form-urlencoded
    const formData = new URLSearchParams()
    formData.append('username', data.username)
    formData.append('password', data.password)
    return apiClient.post('/auth/login', formData, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    }).then((res) => res.data)
  },

  logout: () =>
    apiClient.post('/auth/logout').then((res) => res.data),

  getCurrentUser: () =>
    apiClient.get('/auth/me').then((res) => res.data),

  forgotPassword: (email: string) =>
    apiClient.post('/auth/forgot-password', { email }).then((res) => res.data),

  resetPassword: (token: string, newPassword: string) =>
    apiClient.post('/auth/reset-password', { token, new_password: newPassword }).then((res) => res.data),
}

// Patients API
export const patientsAPI = {
  getAll: (params?: PatientSearchParams) =>
    apiClient.get('/patients/', { params }).then((res) => res.data),

  getById: (id: string) =>
    apiClient.get(`/patients/${id}`).then((res) => res.data),

  create: (data: PatientCreate) =>
    apiClient.post('/patients/', data).then((res) => res.data),

  update: (id: string, data: PatientUpdate) =>
    apiClient.put(`/patients/${id}`, data).then((res) => res.data),

  delete: (id: string) =>
    apiClient.delete(`/patients/${id}`).then((res) => res.data),
}

// Doctors API
export const doctorsAPI = {
  getAll: (params?: DoctorSearchParams) =>
    apiClient.get('/doctors/', { params }).then((res) => res.data),

  getById: (id: string) =>
    apiClient.get(`/doctors/${id}`).then((res) => res.data),

  create: (data: DoctorCreate) =>
    apiClient.post('/doctors/', data).then((res) => res.data),

  update: (id: string, data: DoctorUpdate) =>
    apiClient.put(`/doctors/${id}`, data).then((res) => res.data),

  delete: (id: string) =>
    apiClient.delete(`/doctors/${id}`).then((res) => res.data),
}

// Appointments API
export const appointmentsAPI = {
  getAll: (params?: AppointmentSearchParams) =>
    apiClient.get('/appointments/', { params }).then((res) => res.data),

  getById: (id: string) =>
    apiClient.get(`/appointments/${id}`).then((res) => res.data),

  create: (data: AppointmentCreate) =>
    apiClient.post('/appointments/', data).then((res) => res.data),

  update: (id: string, data: AppointmentUpdate) =>
    apiClient.put(`/appointments/${id}`, data).then((res) => res.data),

  delete: (id: string) =>
    apiClient.delete(`/appointments/${id}`).then((res) => res.data),
}

// Billing API
export const billingAPI = {
  getAll: (params?: BillSearchParams) =>
    apiClient.get('/billing/bills', { params }).then((res) => res.data),

  getById: (id: string) =>
    apiClient.get(`/billing/bills/${id}`).then((res) => res.data),

  create: (data: BillCreate) =>
    apiClient.post('/billing/bills', data).then((res) => res.data),

  update: (id: string, data: BillUpdate) =>
    apiClient.put(`/billing/bills/${id}`, data).then((res) => res.data),

  delete: (id: string) =>
    apiClient.delete(`/billing/bills/${id}`).then((res) => res.data),
}

// Dashboard API
export const dashboardAPI = {
  getStats: () =>
    apiClient.get('/dashboard/stats').then((res) => res.data),

  getStatsDev: () =>
    apiClient.get('/dashboard/stats').then((res) => res.data),
}

// Analytics API
export const analyticsAPI = {
  getPatientGrowth: () =>
    apiClient.get('/dashboard/analytics/patient-growth').then((res) => res.data),

  getRevenueTrends: () =>
    apiClient.get('/dashboard/analytics/revenue-trends').then((res) => res.data),

  getDepartmentDistribution: () =>
    apiClient.get('/dashboard/analytics/department-distribution').then((res) => res.data),

  getGenderDistribution: () =>
    apiClient.get('/dashboard/analytics/gender-distribution').then((res) => res.data),

  getAgeGroupDistribution: () =>
    apiClient.get('/dashboard/analytics/age-distribution').then((res) => res.data),
}

// Inventory API
export const inventoryAPI = {
  getAll: (params?: InventorySearchParams) =>
    apiClient.get('/inventory/', { params }).then((res) => res.data),

  create: (data: InventoryCreate) =>
    apiClient.post('/inventory/', data).then((res) => res.data),

  update: (id: string, data: InventoryUpdate) =>
    apiClient.put(`/inventory/${id}`, data).then((res) => res.data),

  delete: (id: string) =>
    apiClient.delete(`/inventory/${id}`).then((res) => res.data),
}

// Medical Records API
export const recordsAPI = {
  create: (data: RecordCreate) =>
    apiClient.post('/medical-records/', data).then((res) => res.data),
  getByPatientId: (patientId: string) =>
    apiClient.get(`/medical-records/patient/${patientId}`).then((res) => res.data),
}

// Queue API
export const queueAPI = {
  getRoomDisplay: (doctorId: string) =>
    apiClient.get('/admin/queue/room-display', { params: { doctor_id: doctorId } }).then((res) => res.data),
  callNext: (doctorId: string) =>
    apiClient.post('/admin/queue/call-next', { doctor_id: doctorId }).then((res) => res.data),
  noShow: (appointmentId: string) =>
    apiClient.post('/admin/queue/no-show', { appointment_id: appointmentId }).then((res) => res.data),
}



// Public client — no auth interceptors, for /public/* endpoints
const publicClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

// Public Booking API (no auth required)
export const bookingAPI = {
  getSpecializations: () =>
    publicClient.get('/public/specializations').then((res) => res.data),

  getDoctors: (specialization?: string) =>
    publicClient.get('/public/doctors', { params: { specialization } }).then((res) => res.data),

  getAvailableSlots: (doctorId: string, date: string) =>
    publicClient.get('/public/slots', { params: { doctor_id: doctorId, date } }).then((res) => res.data),

  lookupPatient: (phone: string) =>
    publicClient.post('/public/patient-lookup', { phone }).then((res) => res.data),

  createBooking: (data: PublicBookingCreate) =>
    publicClient.post('/public/booking/create', data).then((res) => res.data),
}

export const leadsAPI = {
  create: (data: LeadCreate) =>
    publicClient.post('/public/leads', data).then((res) => res.data),
}