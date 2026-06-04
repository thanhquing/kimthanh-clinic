import axios, {
  AxiosInstance,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";
// Legacy entity types — hooks and components still depend on these.
// Migrate to @/types (generated) incrementally per module.
import type {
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
  Bill,
  BillCreate,
  BillUpdate,
  BillSearchParams,
  PublicBookingCreate,
  RecordCreate,
  MedicalRecord,
  LeadCreate,
} from "@/types/api";
// Generated types — use for new code and public endpoints (no legacy conflict)
import type {
  Token,
  User as GeneratedUser,
  Payment,
  PaymentCreate,
  DashboardStats,
  InventoryItem,
  InventoryItemWithStock,
  InventoryItemCreate,
  InventoryItemUpdate,
  InventoryItemSearchParams,
  InventoryBatch,
  InventoryBatchCreate,
  InventoryBatchUpdate,
  StockMovement,
  StockMovementSearchParams,
  InventoryStats,
  InventoryAlerts,
  DispenseLine,
  DispenseManualRequest,
  AdjustRequest,
  StockAvailabilityIssue,
  EquipmentAsset,
  EquipmentAssetCreate,
  EquipmentAssetUpdate,
  EquipmentSearchParams,
  WriteoffResult,
  // Legacy aliases — kept until the page rewrite removes them.
  InventoryCreate,
  InventoryUpdate,
  InventorySearchParams,
  PublicBookingResponse,
  PublicDoctorResponse,
  AvailableSlotsResponse,
  PatientLookupResponse,
  RoomDisplayResponse,
  QueuePatientBase,
  LeadResponse,
  AppointmentStatusEnum,
  PaymentIntentResponse,
  AppointmentLookupResponse,
  AuditLog,
} from "@/types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface ApiError extends Error {
  errorCode: number | null;
  // Structured payload BE may attach (e.g. 4045 STOCK_INSUFFICIENT carries
  // ``{ issues: StockAvailabilityIssue[] }`` so FE can render a rich dialog).
  details?: Record<string, unknown>;
  response?: AxiosResponse;
}

const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("access_token");
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Unwrap StandardResponse envelope and surface error_code as a typed error
apiClient.interceptors.response.use(
  (response) => {
    const body = response.data;
    if (body && typeof body === "object" && "success" in body) {
      if (!body.success) {
        const err: ApiError = new Error(
          body.message || "API error",
        ) as ApiError;
        err.errorCode = body.error_code ?? null;
        err.details = body.details ?? undefined;
        err.response = response;
        return Promise.reject(err);
      }
      response.data = body.data;
    }
    return response;
  },
  (error) => {
    const isAuthEndpoint =
      error.config?.url?.startsWith("/auth/login") ||
      error.config?.url?.startsWith("/auth/token");
    if (
      error.response?.status === 401 &&
      typeof window !== "undefined" &&
      !isAuthEndpoint
    ) {
      localStorage.clear();
      window.location.href = "/auth/login";
    }
    const body = error.response?.data;
    if (body && typeof body === "object" && "error_code" in body) {
      const apiErr: ApiError = error as ApiError;
      apiErr.errorCode = body.error_code ?? null;
      if ("details" in body) apiErr.details = (body as { details?: Record<string, unknown> }).details;
    }
    return Promise.reject(error);
  },
);

// ── Auth ─────────────────────────────────────────────────────────────────────

export const authAPI = {
  login: (data: {
    username: string;
    password: string;
    turnstileToken?: string;
  }): Promise<Token> => {
    const formData = new URLSearchParams();
    formData.append("username", data.username);
    formData.append("password", data.password);
    const extraHeaders: Record<string, string> = {
      "Content-Type": "application/x-www-form-urlencoded",
    };
    if (data.turnstileToken)
      extraHeaders["X-Turnstile-Token"] = data.turnstileToken;
    return apiClient
      .post<Token>("/auth/login", formData, { headers: extraHeaders })
      .then((res) => res.data as Token);
  },

  logout: (): Promise<null> =>
    apiClient.post("/auth/logout").then((res) => res.data as null),

  getCurrentUser: (): Promise<GeneratedUser> =>
    apiClient
      .get<GeneratedUser>("/auth/me")
      .then((res) => res.data as GeneratedUser),

  forgotPassword: (email: string): Promise<null> =>
    apiClient
      .post("/auth/forgot-password", { email })
      .then((res) => res.data as null),

  resetPassword: (token: string, newPassword: string): Promise<null> =>
    apiClient
      .post("/auth/reset-password", { token, new_password: newPassword })
      .then((res) => res.data as null),

  getAuditLogs: (params?: {
    limit?: number;
    offset?: number;
    action?: string;
    table_name?: string;
    user_id?: number;
    start_date?: string;
    end_date?: string;
  }): Promise<AuditLog[]> =>
    apiClient
      .get<AuditLog[]>("/auth/audit-logs", { params })
      .then((res) => res.data as AuditLog[]),

  getAuditLogsCount: (params?: {
    action?: string;
    table_name?: string;
    user_id?: number;
    start_date?: string;
    end_date?: string;
  }): Promise<{ total: number }> =>
    apiClient
      .get<{ total: number }>("/auth/audit-logs/count", { params })
      .then((res) => res.data as { total: number }),

  updateMe: (data: { email?: string }): Promise<GeneratedUser> =>
    apiClient.put<GeneratedUser>('/auth/me', data).then((res) => res.data as GeneratedUser),

  changePassword: (data: { current_password: string; new_password: string }): Promise<null> =>
    apiClient.post('/auth/change-password', data).then((res) => res.data as null),

  listUsers: (params?: { skip?: number; limit?: number }): Promise<GeneratedUser[]> =>
    apiClient.get<GeneratedUser[]>('/auth/users', { params }).then((res) => res.data as GeneratedUser[]),

  createUser: (data: { username: string; email: string; password: string; role: string; doctor_id?: number | null }): Promise<GeneratedUser> =>
    apiClient.post<GeneratedUser>('/auth/users', data).then((res) => res.data as GeneratedUser),

  updateUser: (id: number, data: { username?: string; email?: string; role?: string; is_active?: boolean; doctor_id?: number | null }): Promise<GeneratedUser> =>
    apiClient.put<GeneratedUser>(`/auth/users/${id}`, data).then((res) => res.data as GeneratedUser),

  deleteUser: (id: number): Promise<null> =>
    apiClient.delete(`/auth/users/${id}`).then((res) => res.data as null),

  adminResetPassword: (id: number, data: { new_password: string }): Promise<null> =>
    apiClient.post(`/auth/users/${id}/reset-password`, data).then((res) => res.data as null),
};

// ── Patients ─────────────────────────────────────────────────────────────────

export interface PatientStats {
  total: number;
  new_this_week: number;
  active: number;
  with_allergies: number;
}

export const patientsAPI = {
  getAll: (params?: PatientSearchParams): Promise<Patient[]> =>
    apiClient.get("/patients/", { params }).then((res) => res.data),

  getById: (id: string | number): Promise<Patient> =>
    apiClient.get(`/patients/${id}`).then((res) => res.data),

  create: (data: PatientCreate): Promise<Patient> =>
    apiClient.post("/patients/", data).then((res) => res.data),

  update: (id: string | number, data: PatientUpdate): Promise<Patient> =>
    apiClient.put(`/patients/${id}`, data).then((res) => res.data),

  delete: (id: string | number): Promise<null> =>
    apiClient.delete(`/patients/${id}`).then((res) => res.data),

  getStats: (): Promise<PatientStats> =>
    apiClient
      .get<PatientStats>("/patients/stats")
      .then((res) => res.data as PatientStats),

  getAppointments: (id: string | number): Promise<Appointment[]> =>
    apiClient
      .get<Appointment[]>(`/patients/${id}/appointments`)
      .then((res) => res.data as Appointment[]),

  getBills: (id: string | number): Promise<Bill[]> =>
    apiClient
      .get<Bill[]>(`/patients/${id}/bills`)
      .then((res) => res.data as Bill[]),

  listDocuments: (id: string | number): Promise<PatientDocument[]> =>
    apiClient
      .get<PatientDocument[]>(`/patients/${id}/documents`)
      .then((res) => res.data as PatientDocument[]),

  uploadDocument: (
    id: string | number,
    file: File,
    documentType = "general",
    description?: string,
  ): Promise<PatientDocument> => {
    const form = new FormData();
    form.append("file", file);
    form.append("document_type", documentType);
    if (description) form.append("description", description);
    return apiClient
      .post<PatientDocument>(`/patients/${id}/documents`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((res) => res.data as PatientDocument);
  },

  deleteDocument: (
    patientId: string | number,
    docId: string | number,
  ): Promise<null> =>
    apiClient
      .delete(`/patients/${patientId}/documents/${docId}`)
      .then((res) => res.data as null),

  /**
   * Download a patient document. The endpoint requires a Bearer token, so we fetch the
   * binary via the authenticated axios client and trigger a browser save via a blob URL —
   * a bare `<a href>` would not send the JWT.
   */
  downloadDocument: async (
    patientId: string | number,
    docId: string | number,
    fallbackName = "document",
  ): Promise<void> => {
    const res = await apiClient.get(
      `/patients/${patientId}/documents/${docId}/download`,
      {
        responseType: "blob",
      },
    );
    const blob = res.data as Blob;
    // Server sets `content-disposition: attachment; filename="..."` — extract if present.
    const disposition =
      (res.headers?.["content-disposition"] as string | undefined) || "";
    const match = disposition.match(
      /filename\*?=(?:UTF-8'')?["']?([^;"']+)["']?/i,
    );
    const filename = match ? decodeURIComponent(match[1]) : fallbackName;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};

export interface PatientDocument {
  id: number;
  patient_id: number;
  filename: string;
  original_filename: string;
  file_path: string;
  document_type: string;
  description: string | null;
  file_size: number | null;
  uploaded_by: number;
  uploaded_at: string;
}

// ── Doctors ──────────────────────────────────────────────────────────────────

export const doctorsAPI = {
  getAll: (params?: DoctorSearchParams): Promise<Doctor[]> =>
    apiClient.get("/doctors/", { params }).then((res) => res.data),

  getById: (id: string | number): Promise<Doctor> =>
    apiClient.get(`/doctors/${id}`).then((res) => res.data),

  create: (data: DoctorCreate): Promise<Doctor> =>
    apiClient.post("/doctors/", data).then((res) => res.data),

  update: (id: string | number, data: DoctorUpdate): Promise<Doctor> =>
    apiClient.put(`/doctors/${id}`, data).then((res) => res.data),

  delete: (id: string | number): Promise<null> =>
    apiClient.delete(`/doctors/${id}`).then((res) => res.data),

  getSpecializations: (): Promise<string[]> =>
    apiClient
      .get<string[]>("/doctors/specializations")
      .then((res) => res.data as string[]),

  getAppointments: (
    id: string | number,
    params?: { start_date?: string; end_date?: string },
  ): Promise<Appointment[]> =>
    apiClient
      .get<Appointment[]>(`/doctors/${id}/appointments`, { params })
      .then((res) => res.data as Appointment[]),

  listShifts: (id: string | number): Promise<DoctorShift[]> =>
    apiClient
      .get<DoctorShift[]>(`/doctors/${id}/shifts`)
      .then((res) => res.data as DoctorShift[]),

  createShift: (
    id: string | number,
    data: DoctorShiftCreate,
  ): Promise<DoctorShift> =>
    apiClient
      .post<DoctorShift>(`/doctors/${id}/shifts`, data)
      .then((res) => res.data as DoctorShift),

  updateShift: (
    id: string | number,
    shiftId: number,
    data: Partial<DoctorShiftCreate>,
  ): Promise<DoctorShift> =>
    apiClient
      .put<DoctorShift>(`/doctors/${id}/shifts/${shiftId}`, data)
      .then((res) => res.data as DoctorShift),

  deleteShift: (id: string | number, shiftId: number): Promise<null> =>
    apiClient
      .delete(`/doctors/${id}/shifts/${shiftId}`)
      .then((res) => res.data as null),

  getStats: (id: string | number, month: string): Promise<DoctorStats> =>
    apiClient
      .get<DoctorStats>(`/doctors/${id}/stats`, { params: { month } })
      .then((res) => res.data as DoctorStats),
};

export interface DoctorShift {
  id: number;
  doctor_id: number;
  weekday: number; // 0=Mon, 6=Sun
  start_time: string; // "HH:MM"
  end_time: string; // "HH:MM"
  note: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface DoctorShiftCreate {
  weekday: number;
  start_time: string;
  end_time: string;
  note?: string | null;
}

export interface DoctorStats {
  appointments: number;
  completed: number;
  no_shows: number;
  cancelled: number;
  revenue: number;
  no_show_rate: number; // 0..1
}

// ── Appointments ──────────────────────────────────────────────────────────────

export interface AppointmentCheckinLookup {
  id: number;
  appointment_id: string;
  scheduled_datetime: string;
  status: AppointmentStatusEnum;
  queue_number: string | null;
  queue_type: string | null;
  is_paid: boolean;
  check_in_time: string | null;
  reason: string | null;
  patient_id: number;
  patient_code: string;
  patient_name: string;
  patient_phone: string | null;
  doctor_id: number;
  doctor_name: string;
  doctor_specialization: string | null;
}

export const appointmentsAPI = {
  getAll: (params?: AppointmentSearchParams): Promise<Appointment[]> =>
    apiClient.get("/appointments/", { params }).then((res) => res.data),

  getById: (id: string | number): Promise<Appointment> =>
    apiClient.get(`/appointments/${id}`).then((res) => res.data),

  create: (data: AppointmentCreate): Promise<Appointment> =>
    apiClient.post("/appointments/", data).then((res) => res.data),

  update: (
    id: string | number,
    data: AppointmentUpdate,
  ): Promise<Appointment> =>
    apiClient.put(`/appointments/${id}`, data).then((res) => res.data),

  updateStatus: (
    id: string | number,
    status: AppointmentStatusEnum,
  ): Promise<Appointment> =>
    apiClient
      .put(`/appointments/${id}/status`, { status })
      .then((res) => res.data),

  delete: (id: string | number): Promise<null> =>
    apiClient.delete(`/appointments/${id}`).then((res) => res.data),

  lookup: (q: string): Promise<AppointmentCheckinLookup[]> =>
    apiClient
      .get<
        AppointmentCheckinLookup[]
      >("/appointments/lookup", { params: { q } })
      .then((res) => res.data as AppointmentCheckinLookup[]),

  listToday: (): Promise<AppointmentCheckinLookup[]> =>
    apiClient
      .get<AppointmentCheckinLookup[]>("/appointments/today")
      .then((res) => res.data as AppointmentCheckinLookup[]),

  checkIn: (id: number): Promise<AppointmentCheckinLookup> =>
    apiClient
      .post<AppointmentCheckinLookup>(`/appointments/${id}/check-in`)
      .then((res) => res.data as AppointmentCheckinLookup),
};

// ── Billing ───────────────────────────────────────────────────────────────────

export const billingAPI = {
  getAll: (params?: BillSearchParams): Promise<Bill[]> =>
    apiClient.get("/billing/bills", { params }).then((res) => res.data),

  getById: (id: string | number): Promise<Bill> =>
    apiClient.get(`/billing/bills/${id}`).then((res) => res.data),

  create: (data: BillCreate): Promise<Bill> =>
    apiClient.post("/billing/bills", data).then((res) => res.data),

  update: (id: string | number, data: BillUpdate): Promise<Bill> =>
    apiClient.put(`/billing/bills/${id}`, data).then((res) => res.data),

  delete: (id: string | number): Promise<null> =>
    apiClient.delete(`/billing/bills/${id}`).then((res) => res.data),

  createPayment: (
    billId: string | number,
    data: PaymentCreate,
  ): Promise<Payment> =>
    apiClient
      .post<Payment>(`/billing/bills/${billId}/payments`, data)
      .then((res) => res.data as Payment),

  getPayments: (billId: string | number): Promise<Payment[]> =>
    apiClient
      .get<Payment[]>(`/billing/bills/${billId}/payments`)
      .then((res) => res.data as Payment[]),

  getStats: (): Promise<BillingStats> =>
    apiClient
      .get<BillingStats>("/billing/stats")
      .then((res) => res.data as BillingStats),

  getVietQR: (billId: string | number): Promise<BillVietQR> =>
    apiClient
      .get<BillVietQR>(`/billing/bills/${billId}/vietqr`)
      .then((res) => res.data as BillVietQR),

  getPaymentStatus: (billId: string | number): Promise<BillPaymentStatus> =>
    apiClient
      .get<BillPaymentStatus>(`/billing/bills/${billId}/payment-status`)
      .then((res) => res.data as BillPaymentStatus),

  emailBill: (billId: string | number): Promise<BillEmailResult> =>
    apiClient
      .post<BillEmailResult>(`/billing/bills/${billId}/email`)
      .then((res) => res.data as BillEmailResult),
};

export interface BillingStats {
  month_revenue: number
  outstanding: number
  today_paid: number
  month_count: number
}

export interface BillVietQR {
  amount: number
  outstanding: number
  bank_id: string | null
  account_number: string | null
  account_name: string | null
  memo: string
  vietqr_url: string | null
}

export interface BillPaymentStatus {
  bill_id: string
  payment_status: 'pending' | 'paid' | 'partial' | 'cancelled'
  total_amount: number
  paid_amount: number
  outstanding: number
  updated_at: string | null
}

export interface BillEmailResult {
  sent: boolean
  target_email: string | null
  reason?: string | null
}

// ── Dashboard ─────────────────────────────────────────────────────────────────

export const dashboardAPI = {
  getStats: (): Promise<DashboardStats> =>
    apiClient
      .get<DashboardStats>("/dashboard/stats")
      .then((res) => res.data as DashboardStats),

  getStatsDev: (): Promise<DashboardStats> =>
    apiClient
      .get<DashboardStats>("/dashboard/stats")
      .then((res) => res.data as DashboardStats),
};

// ── Analytics ─────────────────────────────────────────────────────────────────

interface ChartDataPoint {
  label: string;
  value: number;
  color?: string;
}

export interface FunnelPoint {
  label: string
  value: number
  color: string
}

export interface RevenueByMethodPoint {
  method: string
  label: string
  value: number
  color: string
}

export interface TopDoctorPoint {
  doctor_id: number
  name: string
  count: number
}

export interface RetentionCohort {
  cohort_labels: string[]    // ["02/2026", "03/2026", …]
  month_offsets: string[]    // ["M+1", "M+2", …]
  matrix: number[][]         // cohorts × horizon, % values 0..100
}

export interface AnalyticsRangeParams {
  from?: string  // YYYY-MM-DD
  to?: string    // YYYY-MM-DD
}

export const analyticsAPI = {
  getPatientGrowth: (): Promise<ChartDataPoint[]> =>
    apiClient
      .get<ChartDataPoint[]>("/dashboard/analytics/patient-growth")
      .then((res) => res.data as ChartDataPoint[]),

  getRevenueTrends: (): Promise<ChartDataPoint[]> =>
    apiClient
      .get<ChartDataPoint[]>("/dashboard/analytics/revenue-trends")
      .then((res) => res.data as ChartDataPoint[]),

  getDepartmentDistribution: (): Promise<ChartDataPoint[]> =>
    apiClient
      .get<ChartDataPoint[]>("/dashboard/analytics/department-distribution")
      .then((res) => res.data as ChartDataPoint[]),

  getGenderDistribution: (): Promise<ChartDataPoint[]> =>
    apiClient
      .get<ChartDataPoint[]>("/dashboard/analytics/gender-distribution")
      .then((res) => res.data as ChartDataPoint[]),

  getAgeGroupDistribution: (): Promise<ChartDataPoint[]> =>
    apiClient
      .get<ChartDataPoint[]>("/dashboard/analytics/age-distribution")
      .then((res) => res.data as ChartDataPoint[]),

  // ── TASK-UI-17 — deep analytics ────────────────────────────────────────
  getFunnel: (params?: AnalyticsRangeParams): Promise<FunnelPoint[]> =>
    apiClient
      .get<FunnelPoint[]>("/dashboard/analytics/funnel", { params })
      .then((res) => res.data as FunnelPoint[]),

  getRevenueByMethod: (params?: AnalyticsRangeParams): Promise<RevenueByMethodPoint[]> =>
    apiClient
      .get<RevenueByMethodPoint[]>("/dashboard/analytics/revenue-by-method", { params })
      .then((res) => res.data as RevenueByMethodPoint[]),

  getTopDoctors: (params?: AnalyticsRangeParams & { limit?: number }): Promise<TopDoctorPoint[]> =>
    apiClient
      .get<TopDoctorPoint[]>("/dashboard/analytics/top-doctors", { params })
      .then((res) => res.data as TopDoctorPoint[]),

  getRetentionCohort: (params?: { cohorts?: number; horizon?: number }): Promise<RetentionCohort> =>
    apiClient
      .get<RetentionCohort>("/dashboard/analytics/retention-cohort", { params })
      .then((res) => res.data as RetentionCohort),
};

// ── Inventory (TASK-UI-19.5) ──────────────────────────────────────────────────
// Routes:
//   GET    /inventory/items                    list with computed stock
//   GET    /inventory/items/{id}               single item enriched
//   POST   /inventory/items                    create (admin)
//   PUT    /inventory/items/{id}               update (admin)
//   DELETE /inventory/items/{id}               soft-delete
//   GET    /inventory/items/{id}/batches       batches sort expiry asc
//   POST   /inventory/items/{id}/batches       receive a new lot
//   PUT    /inventory/batches/{id}             edit batch metadata
//   DELETE /inventory/batches/{id}             only if untouched
//   POST   /inventory/items/{id}/dispense      manual dispense (FIFO)
//   POST   /inventory/items/{id}/adjust        kiểm kê
//   POST   /inventory/writeoff-expired         dry_run preview / commit
//   GET    /inventory/movements                ledger timeline
//   GET    /inventory/movements/count          total for pagination
//   GET    /inventory/stats                    4 KPIs
//   GET    /inventory/alerts                   low_stock + expiring_soon
//   POST   /inventory/check-availability       pre-flight for consultation

export const inventoryAPI = {
  // Items
  listItems: (params?: InventoryItemSearchParams): Promise<InventoryItemWithStock[]> =>
    apiClient.get("/inventory/items", { params }).then((res) => res.data),
  getItem: (id: number | string): Promise<InventoryItemWithStock> =>
    apiClient.get(`/inventory/items/${id}`).then((res) => res.data),
  createItem: (data: InventoryItemCreate): Promise<InventoryItem> =>
    apiClient.post("/inventory/items", data).then((res) => res.data),
  updateItem: (id: number | string, data: InventoryItemUpdate): Promise<InventoryItem> =>
    apiClient.put(`/inventory/items/${id}`, data).then((res) => res.data),
  deleteItem: (id: number | string): Promise<void> =>
    apiClient.delete(`/inventory/items/${id}`).then((res) => res.data),

  // Batches
  listBatches: (itemId: number | string): Promise<InventoryBatch[]> =>
    apiClient.get(`/inventory/items/${itemId}/batches`).then((res) => res.data),
  receiveBatch: (itemId: number | string, data: InventoryBatchCreate): Promise<InventoryBatch> =>
    apiClient.post(`/inventory/items/${itemId}/batches`, data).then((res) => res.data),
  updateBatch: (batchId: number | string, data: InventoryBatchUpdate): Promise<InventoryBatch> =>
    apiClient.put(`/inventory/batches/${batchId}`, data).then((res) => res.data),
  deleteBatch: (batchId: number | string): Promise<void> =>
    apiClient.delete(`/inventory/batches/${batchId}`).then((res) => res.data),

  // Mutations on stock
  dispense: (itemId: number | string, data: DispenseManualRequest): Promise<StockMovement[]> =>
    apiClient.post(`/inventory/items/${itemId}/dispense`, data).then((res) => res.data),
  adjust: (itemId: number | string, data: AdjustRequest): Promise<StockMovement> =>
    apiClient.post(`/inventory/items/${itemId}/adjust`, data).then((res) => res.data),
  writeoffExpired: (params?: { dry_run?: boolean }): Promise<WriteoffResult[]> =>
    apiClient.post("/inventory/writeoff-expired", null, { params }).then((res) => res.data),

  // Read-only ledger / aggregates
  listMovements: (params?: StockMovementSearchParams): Promise<StockMovement[]> =>
    apiClient.get("/inventory/movements", { params }).then((res) => res.data),
  countMovements: (params?: Omit<StockMovementSearchParams, "skip" | "limit">): Promise<{ total: number }> =>
    apiClient.get("/inventory/movements/count", { params }).then((res) => res.data),
  getStats: (): Promise<InventoryStats> =>
    apiClient.get("/inventory/stats").then((res) => res.data),
  getAlerts: (expiryWindowDays = 30): Promise<InventoryAlerts> =>
    apiClient
      .get("/inventory/alerts", { params: { expiry_window_days: expiryWindowDays } })
      .then((res) => res.data),
  checkAvailability: (lines: DispenseLine[]): Promise<StockAvailabilityIssue[]> =>
    apiClient.post("/inventory/check-availability", lines).then((res) => res.data),
};

// ── Equipment (TASK-UI-19.5) ──────────────────────────────────────────────────

export const equipmentAPI = {
  list: (params?: EquipmentSearchParams): Promise<EquipmentAsset[]> =>
    apiClient.get("/equipment/", { params }).then((res) => res.data),
  get: (id: number | string): Promise<EquipmentAsset> =>
    apiClient.get(`/equipment/${id}`).then((res) => res.data),
  create: (data: EquipmentAssetCreate): Promise<EquipmentAsset> =>
    apiClient.post("/equipment/", data).then((res) => res.data),
  update: (id: number | string, data: EquipmentAssetUpdate): Promise<EquipmentAsset> =>
    apiClient.put(`/equipment/${id}`, data).then((res) => res.data),
  // 2-step soft delete: first call sets status=retired, second hard-deletes.
  delete: (id: number | string): Promise<void> =>
    apiClient.delete(`/equipment/${id}`).then((res) => res.data),
};

// ── Drugs ─────────────────────────────────────────────────────────────────────

export interface DrugItem {
  id: number;
  name: string;
  generic_name: string | null;
  form: string | null;
  strength: string | null;
  unit: string | null;
  default_dosage: string | null;
  default_frequency: string | null;
  default_duration: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string | null;
}

export const drugsAPI = {
  search: (q?: string, limit = 20): Promise<DrugItem[]> =>
    apiClient
      .get<DrugItem[]>("/drugs/", { params: { q: q || undefined, limit } })
      .then((res) => res.data as DrugItem[]),
};

// ── Medical Records ───────────────────────────────────────────────────────────

export interface RecordSearchParams {
  skip?: number
  limit?: number
  doctor_id?: number
  patient_id?: number
  q?: string
  from?: string   // YYYY-MM-DD
  to?: string     // YYYY-MM-DD
}

export const recordsAPI = {
  create: (data: RecordCreate): Promise<MedicalRecord> =>
    apiClient.post("/medical-records/", data).then((res) => res.data),

  getByPatientId: (patientId: string): Promise<MedicalRecord[]> =>
    apiClient
      .get(`/medical-records/patient/${patientId}`)
      .then((res) => res.data),

  list: (params?: RecordSearchParams): Promise<MedicalRecord[]> =>
    apiClient
      .get<MedicalRecord[]>('/medical-records/', { params })
      .then((res) => res.data as MedicalRecord[]),

  count: (params?: RecordSearchParams): Promise<{ total: number }> =>
    apiClient
      .get<{ total: number }>('/medical-records/count', { params })
      .then((res) => res.data as { total: number }),

  getById: (id: string | number): Promise<MedicalRecord> =>
    apiClient
      .get<MedicalRecord>(`/medical-records/${id}`)
      .then((res) => res.data as MedicalRecord),

  update: (id: string | number, data: RecordCreate): Promise<MedicalRecord> =>
    apiClient
      .put<MedicalRecord>(`/medical-records/${id}`, data)
      .then((res) => res.data as MedicalRecord),

  delete: (id: string | number): Promise<null> =>
    apiClient.delete(`/medical-records/${id}`).then((res) => res.data as null),
};

// ── Queue ─────────────────────────────────────────────────────────────────────

export const queueAPI = {
  getRoomDisplay: (doctorId: string): Promise<RoomDisplayResponse> =>
    apiClient
      .get<RoomDisplayResponse>("/admin/queue/room-display", {
        params: { doctor_id: doctorId },
      })
      .then((res) => res.data as RoomDisplayResponse),

  callNext: (
    doctorId: string,
  ): Promise<{ next_patient: QueuePatientBase | null }> =>
    apiClient
      .post<{
        next_patient: QueuePatientBase | null;
      }>("/admin/queue/call-next", { doctor_id: doctorId })
      .then((res) => res.data as { next_patient: QueuePatientBase | null }),

  noShow: (appointmentId: string): Promise<Record<string, never>> =>
    apiClient
      .post<
        Record<string, never>
      >("/admin/queue/no-show", { appointment_id: appointmentId })
      .then((res) => res.data as Record<string, never>),
};

// ── Public client — no auth interceptors ─────────────────────────────────────

const publicClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

// publicClient also unwraps the StandardResponse envelope
publicClient.interceptors.response.use(
  (response) => {
    const body = response.data;
    if (body && typeof body === "object" && "success" in body) {
      if (!body.success) {
        const err: ApiError = new Error(
          body.message || "API error",
        ) as ApiError;
        err.errorCode = body.error_code ?? null;
        err.details = body.details ?? undefined;
        err.response = response;
        return Promise.reject(err);
      }
      response.data = body.data;
    }
    return response;
  },
  (error) => {
    const body = error.response?.data;
    if (body && typeof body === "object" && "error_code" in body) {
      const apiErr: ApiError = error as ApiError;
      apiErr.errorCode = body.error_code ?? null;
      if ("details" in body) apiErr.details = (body as { details?: Record<string, unknown> }).details;
    }
    return Promise.reject(error);
  },
);

// ── Public Booking ────────────────────────────────────────────────────────────

export const bookingAPI = {
  getSpecializations: (): Promise<string[]> =>
    publicClient
      .get<string[]>("/public/specializations")
      .then((res) => res.data as string[]),

  getDoctors: (specialization?: string): Promise<PublicDoctorResponse[]> =>
    publicClient
      .get<
        PublicDoctorResponse[]
      >("/public/doctors", { params: { specialization } })
      .then((res) => res.data as PublicDoctorResponse[]),

  getAvailableSlots: (
    doctorId: string,
    date: string,
  ): Promise<AvailableSlotsResponse> =>
    publicClient
      .get<AvailableSlotsResponse>("/public/slots", {
        params: { doctor_id: doctorId, date },
      })
      .then((res) => res.data as AvailableSlotsResponse),

  lookupPatient: (phone: string): Promise<PatientLookupResponse> =>
    publicClient
      .post<PatientLookupResponse>("/public/patient-lookup", { phone })
      .then((res) => res.data as PatientLookupResponse),

  createBooking: (
    data: PublicBookingCreate,
    turnstileToken?: string,
  ): Promise<PublicBookingResponse> => {
    const headers: Record<string, string> = {};
    if (turnstileToken) headers["X-Turnstile-Token"] = turnstileToken;
    return publicClient
      .post<PublicBookingResponse>("/public/booking/create", data, { headers })
      .then((res) => res.data as PublicBookingResponse);
  },

  getPaymentIntent: (intentId: string): Promise<PaymentIntentResponse> =>
    publicClient
      .get<PaymentIntentResponse>(`/public/payments/intent/${intentId}`)
      .then((res) => res.data as PaymentIntentResponse),

  getAppointment: (appointmentId: string): Promise<AppointmentLookupResponse> =>
    publicClient
      .get<AppointmentLookupResponse>(`/public/appointments/${appointmentId}`)
      .then((res) => res.data as AppointmentLookupResponse),
};

export const leadsAPI = {
  create: (
    data: LeadCreate,
    turnstileToken?: string,
  ): Promise<LeadResponse> => {
    const headers: Record<string, string> = {};
    if (turnstileToken) headers["X-Turnstile-Token"] = turnstileToken;
    return publicClient
      .post<LeadResponse>("/public/leads", data, { headers })
      .then((res) => res.data as LeadResponse);
  },
};

// ── Settings (TASK-UI-19) ────────────────────────────────────────────────────

export interface WorkingHourDay {
  open: boolean
  start: string
  end: string
}

export interface ClinicSettings {
  name: string
  hotline: string
  address: string
  working_hours: WorkingHourDay[]
  slot_duration_minutes: number
  queue_prefix: string
  marquee_text: string
  vietqr_bank_id: string
  vietqr_account_number: string
  vietqr_account_name: string
  updated_at?: string | null
}

export type ClinicSettingsUpdate = Partial<ClinicSettings>

export interface Service {
  id: number
  name: string
  description?: string | null
  price: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ServiceCreate {
  name: string
  description?: string
  price: number
  is_active?: boolean
}

export type ServiceUpdate = Partial<ServiceCreate>

export interface NotificationConfig {
  sms_enabled: boolean
  sms_provider?: string | null
  sms_api_key_masked?: string | null
  sms_sender_name?: string | null
  sms_template_appointment: string

  zalo_enabled: boolean
  zalo_oa_id?: string | null
  zalo_access_token_masked?: string | null
  zalo_template_appointment: string

  email_enabled: boolean
  email_template_appointment_subject: string
  email_template_appointment_body: string

  updated_at?: string | null
}

export interface NotificationConfigUpdate {
  sms_enabled?: boolean
  sms_provider?: string
  sms_api_key?: string
  sms_sender_name?: string
  sms_template_appointment?: string

  zalo_enabled?: boolean
  zalo_oa_id?: string
  zalo_access_token?: string
  zalo_template_appointment?: string

  email_enabled?: boolean
  email_template_appointment_subject?: string
  email_template_appointment_body?: string
}

export const settingsAPI = {
  getClinic: (): Promise<ClinicSettings> =>
    apiClient.get<ClinicSettings>('/settings/clinic').then((res) => res.data as ClinicSettings),

  updateClinic: (data: ClinicSettingsUpdate): Promise<ClinicSettings> =>
    apiClient.patch<ClinicSettings>('/settings/clinic', data).then((res) => res.data as ClinicSettings),

  getNotifications: (): Promise<NotificationConfig> =>
    apiClient.get<NotificationConfig>('/settings/notifications').then((res) => res.data as NotificationConfig),

  updateNotifications: (data: NotificationConfigUpdate): Promise<NotificationConfig> =>
    apiClient.patch<NotificationConfig>('/settings/notifications', data).then((res) => res.data as NotificationConfig),
}

export const servicesAPI = {
  list: (params?: { q?: string; is_active?: boolean }): Promise<Service[]> =>
    apiClient.get<Service[]>('/services/', { params }).then((res) => res.data as Service[]),

  create: (data: ServiceCreate): Promise<Service> =>
    apiClient.post<Service>('/services/', data).then((res) => res.data as Service),

  update: (id: number, data: ServiceUpdate): Promise<Service> =>
    apiClient.put<Service>(`/services/${id}`, data).then((res) => res.data as Service),

  delete: (id: number): Promise<null> =>
    apiClient.delete(`/services/${id}`).then((res) => res.data as null),
}

// OWNER-01 — platform-owner area. Expands with OWNER-02+ (clinics, subscriptions).
export interface OwnerDashboard {
  owner: string
  clinics_total: number
  message: string
}

export const ownerAPI = {
  getDashboard: (): Promise<OwnerDashboard> =>
    apiClient.get<OwnerDashboard>('/owner/dashboard').then((res) => res.data as OwnerDashboard),
}
