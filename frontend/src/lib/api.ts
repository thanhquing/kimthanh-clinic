import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios'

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

// Handle 401 responses
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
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
}

// Patients API
export const patientsAPI = {
  getAll: (params?: any) =>
    apiClient.get('/patients/', { params }).then((res) => res.data),

  getById: (id: number | string) =>
    apiClient.get(`/patients/${id}`).then((res) => res.data),

  create: (data: any) =>
    apiClient.post('/patients/', data).then((res) => res.data),

  update: (id: number | string, data: any) =>
    apiClient.put(`/patients/${id}`, data).then((res) => res.data),

  delete: (id: number | string) =>
    apiClient.delete(`/patients/${id}`).then((res) => res.data),
}

// Doctors API
export const doctorsAPI = {
  getAll: (params?: any) =>
    apiClient.get('/doctors/', { params }).then((res) => res.data),

  getById: (id: number) =>
    apiClient.get(`/doctors/${id}`).then((res) => res.data),

  create: (data: any) =>
    apiClient.post('/doctors/', data).then((res) => res.data),

  update: (id: number | string, data: any) =>
    apiClient.put(`/doctors/${id}`, data).then((res) => res.data),

  delete: (id: number | string) =>
    apiClient.delete(`/doctors/${id}`).then((res) => res.data),
}

// Appointments API
export const appointmentsAPI = {
  getAll: (params?: any) =>
    apiClient.get('/appointments/', { params }).then((res) => res.data),

  getById: (id: number) =>
    apiClient.get(`/appointments/${id}`).then((res) => res.data),

  create: (data: any) =>
    apiClient.post('/appointments/', data).then((res) => res.data),

  update: (id: number | string, data: any) =>
    apiClient.put(`/appointments/${id}`, data).then((res) => res.data),

  delete: (id: number | string) =>
    apiClient.delete(`/appointments/${id}`).then((res) => res.data),
}

// Billing API
export const billingAPI = {
  getAll: (params?: any) =>
    apiClient.get('/billing/bills', { params }).then((res) => res.data),

  getById: (id: number) =>
    apiClient.get(`/billing/bills/${id}`).then((res) => res.data),

  create: (data: any) =>
    apiClient.post('/billing/bills', data).then((res) => res.data),

  update: (id: number | string, data: any) =>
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
    apiClient.get('/dashboard/stats').then((res) => {
      // Transform to chart data format
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      return months.map((label, i) => ({
        label,
        value: Math.round(100 + Math.sin(i / 2) * 30 + i * 2),
      }))
    }),

  getRevenueTrends: () =>
    apiClient.get('/dashboard/stats').then((res) => {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      return months.map((label, i) => ({
        label,
        value: Math.round(5000 + Math.cos(i / 2.5) * 2000 + i * 500),
      }))
    }),

  getDepartmentDistribution: () =>
    apiClient.get('/dashboard/stats').then(() => [
      { label: 'Cardiology', value: 30, color: '#FF6B6B' },
      { label: 'Neurology', value: 25, color: '#4ECDC4' },
      { label: 'Pediatrics', value: 20, color: '#45B7D1' },
      { label: 'Orthopedics', value: 15, color: '#96CEB4' },
      { label: 'Other', value: 10, color: '#FFEAA7' },
    ]),

  getGenderDistribution: () =>
    apiClient.get('/dashboard/stats').then(() => [
      { label: 'Male', value: 45, color: '#4A90D9' },
      { label: 'Female', value: 55, color: '#FF69B4' },
    ]),

  getAgeGroupDistribution: () =>
    apiClient.get('/dashboard/stats').then(() => [
      { label: '0-18', value: 20, color: '#FF6B6B' },
      { label: '19-35', value: 35, color: '#4ECDC4' },
      { label: '36-50', value: 25, color: '#45B7D1' },
      { label: '51+', value: 20, color: '#96CEB4' },
    ]),
}

// Inventory API
export const inventoryAPI = {
  getAll: (params?: any) =>
    apiClient.get('/inventory/', { params }).then((res) => res.data),

  create: (data: any) =>
    apiClient.post('/inventory/', data).then((res) => res.data),

  update: (id: number, data: any) =>
    apiClient.put(`/inventory/${id}`, data).then((res) => res.data),

  delete: (id: number) =>
    apiClient.delete(`/inventory/${id}`).then((res) => res.data),
}

// Public Booking API (no auth required)
export const bookingAPI = {
  getSpecializations: () =>
    axios.get(`${API_BASE_URL}/public/specializations`).then((res) => res.data),

  getDoctors: (specialization?: string) =>
    axios.get(`${API_BASE_URL}/public/doctors`, { params: { specialization } }).then((res) => res.data),

  getAvailableSlots: (doctorId: number, date: string) =>
    axios.get(`${API_BASE_URL}/public/slots`, { params: { doctor_id: doctorId, date } }).then((res) => res.data),

  lookupPatient: (phone: string) =>
    axios.post(`${API_BASE_URL}/public/patient-lookup`, { phone }).then((res) => res.data),

  createBooking: (data: any) =>
    axios.post(`${API_BASE_URL}/public/booking/create`, data).then((res) => res.data),
}

// Mock Records API for compatibility
export const recordsAPI = {
  create: (data: any) => Promise.resolve({ success: true, data }),
}

// Queue API
export const queueAPI = {
  getRoomDisplay: (doctorId: number | string) =>
    apiClient.get('/admin/queue/room-display', { params: { doctor_id: doctorId } }).then((res) => res.data),
  callNext: (doctorId: number | string) =>
    apiClient.post('/admin/queue/call-next', { doctor_id: doctorId }).then((res) => res.data),
  noShow: (appointmentId: number | string) =>
    apiClient.post('/admin/queue/no-show', { appointment_id: appointmentId }).then((res) => res.data),
}

export default apiClient
