# 🖥️ Kimthanh Clinic — Frontend Architecture

Tài liệu chi tiết về kiến trúc frontend, tổ chức code, công nghệ sử dụng và các quy ước quan trọng.

---

## 1. Tech Stack

| Công nghệ | Version | Mục đích |
|-----------|---------|----------|
| Next.js | 14.0.4 | Framework (App Router) |
| React | 18.2.0 | UI Library |
| TypeScript | 5.3.3 | Type safety |
| Tailwind CSS | 3.4.3 | Utility-first CSS |
| @tanstack/react-query | 5.17.9 | Server state management |
| zustand | 4.4.7 | Client state management |
| react-hook-form | 7.48.2 | Form management |
| zod | 3.22.4 | Schema validation |
| @hookform/resolvers | 3.3.2 | Zod resolver for react-hook-form |
| framer-motion | 10.16.16 | Animations |
| recharts | 2.8.0 | Charts & graphs |
| lucide-react | 0.303.0 | Icons |
| @radix-ui/* | Various | Accessible UI primitives |
| axios | 1.6.2 | HTTP client |
| date-fns | 2.30.0 | Date utilities |
| react-hot-toast | 2.4.1 | Toast notifications |
| tailwind-merge | 2.6.0 | Class merging utility |
| clsx | 2.1.1 | Conditional classes |
| class-variance-authority | 0.7.1 | Component variants |

---

## 2. Directory Structure

```
frontend/
├── public/                          # Static assets
│   ├── file.svg
│   ├── globe.svg
│   ├── next.svg
│   ├── vercel.svg
│   └── window.svg
├── src/
│   ├── __tests__/                   # Test files
│   │   ├── styling.test.tsx
│   │   ├── components/
│   │   │   ├── AuthContext.test.tsx
│   │   │   ├── Sidebar.test.tsx
│   │   │   └── UI/
│   │   │       └── Card.test.tsx
│   │   └── pages/
│   │       └── LoginPage.test.tsx
│   ├── app/                         # Next.js App Router
│   │   ├── globals.css              # Global styles
│   │   ├── layout.tsx               # Root layout
│   │   ├── page.tsx                 # Home page (/)
│   │   ├── favicon.ico
│   │   ├── auth/
│   │   │   └── login/
│   │   │       └── page.tsx         # /auth/login
│   │   └── dashboard/
│   │       ├── layout.tsx           # Dashboard layout (sidebar + header)
│   │       ├── page.tsx             # /dashboard
│   │       ├── analytics/
│   │       │   └── page.tsx         # /dashboard/analytics
│   │       ├── appointments/
│   │       │   └── page.tsx         # /dashboard/appointments
│   │       ├── billing/
│   │       │   ├── page.tsx         # /dashboard/billing
│   │       │   └── BillForm.tsx     # Bill form (local component)
│   │       ├── doctors/
│   │       │   └── page.tsx         # /dashboard/doctors
│   │       ├── inventory/
│   │       │   └── page.tsx         # /dashboard/inventory
│   │       ├── patients/
│   │       │   └── page.tsx         # /dashboard/patients
│   │       ├── records/
│   │       │   └── page.tsx         # /dashboard/records
│   │       └── system/
│   │           └── page.tsx         # /dashboard/system
│   ├── components/                  # Reusable components
│   │   ├── appointments/
│   │   │   └── AppointmentList.tsx
│   │   ├── bills/
│   │   │   ├── BillDetails.tsx
│   │   │   └── BillList.tsx
│   │   ├── charts/
│   │   │   ├── AnimatedBarChart.tsx
│   │   │   ├── AnimatedLineChart.tsx
│   │   │   ├── AnimatedPieChart.tsx
│   │   │   ├── AnimatedStatsCard.tsx
│   │   │   └── LineChartCard.tsx
│   │   ├── doctors/
│   │   │   └── DoctorList.tsx
│   │   ├── forms/
│   │   │   ├── AppointmentForm.tsx
│   │   │   ├── BillForm.tsx
│   │   │   ├── DoctorForm.tsx
│   │   │   ├── LoginForm.tsx
│   │   │   └── PatientForm.tsx
│   │   ├── inventory/
│   │   │   ├── InventoryForm.tsx
│   │   │   └── InventoryList.tsx
│   │   ├── layout/
│   │   │   ├── DashboardStats.tsx
│   │   │   ├── Header.tsx
│   │   │   └── Sidebar.tsx
│   │   ├── patients/
│   │   │   └── PatientList.tsx
│   │   ├── providers/
│   │   │   └── theme-provider.tsx
│   │   ├── records/
│   │   │   ├── RecordForm.tsx
│   │   │   └── RecordList.tsx
│   │   └── ui/
│   │       ├── alert.tsx
│   │       ├── animated-card.tsx
│   │       ├── badge.tsx
│   │       ├── button.tsx
│   │       ├── Card.tsx
│   │       ├── dialog.tsx
│   │       ├── dropdown-menu.tsx
│   │       ├── glass-card.tsx
│   │       ├── input.tsx
│   │       ├── label.tsx
│   │       ├── loading-spinner.tsx
│   │       ├── NotificationSystem.tsx
│   │       ├── Table.tsx
│   │       ├── tabs.tsx
│   │       ├── theme-toggle.tsx
│   │       └── tooltip.tsx
│   ├── hooks/                      # Custom React hooks
│   │   ├── use-auth.ts
│   │   ├── use-doctors.ts
│   │   └── use-patients.ts
│   └── types/                      # TypeScript type definitions
│       ├── schema.d.ts              # Auto-generated from backend OpenAPI — DO NOT EDIT
│       ├── index.ts                 # Clean re-exports + frontend-only types (import from here)
│       └── api.ts                   # Legacy manual types — being phased out
├── .gitignore
├── components.json                 # shadcn/ui config
├── Dockerfile.dev
├── Dockerfile.prod
├── eslint.config.mjs
├── jest.config.js
├── jest.setup.js
├── next.config.js
├── package.json
├── postcss.config.js
├── postcss.config.mjs
├── tailwind.config.js
└── tsconfig.json
```

---

## 3. Routing Architecture

### App Router (Next.js 14)

Tất cả routing sử dụng App Router với file-based routing:

```
/                            → src/app/page.tsx
/auth/login                  → src/app/auth/login/page.tsx
/dashboard                   → src/app/dashboard/page.tsx
/dashboard/analytics         → src/app/dashboard/analytics/page.tsx
/dashboard/appointments      → src/app/dashboard/appointments/page.tsx
/dashboard/billing           → src/app/dashboard/billing/page.tsx
/dashboard/doctors           → src/app/dashboard/doctors/page.tsx
/dashboard/inventory         → src/app/dashboard/inventory/page.tsx
/dashboard/patients          → src/app/dashboard/patients/page.tsx
/dashboard/records           → src/app/dashboard/records/page.tsx
/dashboard/system            → src/app/dashboard/system/page.tsx
```

### Layout Nesting

```
Root Layout (app/layout.tsx)
├── Home Page (app/page.tsx)
├── Auth Layout
│   └── Login Page (app/auth/login/page.tsx)
└── Dashboard Layout (app/dashboard/layout.tsx) ← Sidebar + Header
    ├── Dashboard Page
    ├── Analytics Page
    ├── Appointments Page
    ├── Billing Page
    ├── Doctors Page
    ├── Inventory Page
    ├── Patients Page
    ├── Records Page
    └── System Page
```

---

## 4. Component Organization

### Categorization Strategy

```
components/
├── ui/              → UI Primitives (Button, Input, Card, Table, Dialog, etc.)
├── layout/          → Layout Components (Header, Sidebar, DashboardStats)
├── forms/           → Form Components (LoginForm, PatientForm, DoctorForm, etc.)
├── {feature}/       → Feature-specific Components
│   ├── appointments/
│   ├── bills/
│   ├── charts/
│   ├── doctors/
│   ├── inventory/
│   ├── patients/
│   └── records/
└── providers/       → Context Providers (ThemeProvider)
```

### UI Primitives

Tất cả UI primitives trong `components/ui/`:

| Component | File | Base |
|-----------|------|------|
| Button | `button.tsx` | Custom |
| Input | `input.tsx` | Custom |
| Label | `label.tsx` | @radix-ui/react-label |
| Card | `Card.tsx` | Custom |
| Table | `Table.tsx` | Custom |
| Dialog | `dialog.tsx` | @radix-ui/react-dialog |
| DropdownMenu | `dropdown-menu.tsx` | @radix-ui/react-dropdown-menu |
| Tabs | `tabs.tsx` | @radix-ui/react-tabs |
| Tooltip | `tooltip.tsx` | @radix-ui/react-tooltip |
| Badge | `badge.tsx` | Custom |
| Alert | `alert.tsx` | Custom |
| LoadingSpinner | `loading-spinner.tsx` | Custom |
| ThemeToggle | `theme-toggle.tsx` | Custom |
| NotificationSystem | `NotificationSystem.tsx` | Custom |
| GlassCard | `glass-card.tsx` | Custom |
| AnimatedCard | `animated-card.tsx` | Custom (framer-motion) |

---

## 5. State Management Architecture

```
┌─────────────────────────────────────────────────┐
│              State Management Stack              │
├─────────────────────────────────────────────────┤
│ Server State                                    │
│ └── @tanstack/react-query                       │
│     ├── Cache API responses                     │
│     ├── Auto-refetch                            │
│     └── Optimistic updates                      │
├─────────────────────────────────────────────────┤
│ Form State                                      │
│ └── react-hook-form + zod                       │
│     ├── Type-safe form schemas                  │
│     ├── Client-side validation                  │
│     └── Error handling                          │
├─────────────────────────────────────────────────┤
│ UI State                                        │
│ └── zustand                                     │
│     ├── Theme state                             │
│     ├── Sidebar collapse                        │
│     └── Global UI preferences                   │
├─────────────────────────────────────────────────┤
│ URL State                                       │
│ └── Next.js App Router                          │
│     ├── Search params                           │
│     └── Route params                            │
└─────────────────────────────────────────────────┘
```

### State Hoisting Rules
1. **Server State** → `@tanstack/react-query` (API data)
2. **Form State** → `react-hook-form` (local to form)
3. **UI Preferences** → `zustand` (theme, sidebar)
4. **Navigation State** → URL params (filters, pagination)

---

## 6. Data Fetching Pattern

**Tất cả server state phải đi qua React Query** — không có `useEffect + fetch` loops, không có raw `axios` calls trong components/pages. Tham khảo [components/providers/query-provider.tsx](../frontend/src/components/providers/query-provider.tsx) cho QueryClient defaults (`staleTime: 30s`, `gcTime: 5min`, `retry: 1`, global mutation `onError → toast.error`, DevTools tự bật trong dev).

### Layers

```
lib/
├── api.ts              # Axios instance + low-level API clients (transport only)
├── query-keys.ts       # Centralized hierarchical key factory (`qk.patients.list(params)`, …)
hooks/
├── use-resource.ts     # Generic `createResourceHooks(api, qk.<resource>)` — useList/useDetail/useCreate/useUpdate/useDelete
├── use-patients.ts     # Resource hook for patients (built on use-resource)
├── use-doctors.ts      # Resource hook for doctors
├── use-appointments.ts # Resource hook for appointments
├── use-bills.ts        # Resource hook for bills
├── use-inventory.ts    # Resource hook for inventory
├── use-records.ts      # Custom (records are nested under patient)
├── use-dashboard.ts    # Read-only queries for stats + analytics
├── use-queue.ts        # Queue room display + call-next / no-show mutations
├── use-booking.ts      # Public booking flow
└── use-auth.ts         # Auth state (client state, NOT React Query)
```

### Adding a new resource

1. Add the endpoint group to [lib/api.ts](../frontend/src/lib/api.ts).
2. Register query keys in [lib/query-keys.ts](../frontend/src/lib/query-keys.ts) (`all`, `list(params)`, `detail(id)`).
3. Create `hooks/use-<resource>.ts` with `createResourceHooks(<api>, qk.<resource>)`. Export `useList`, `useDetail`, `useCreate`, `useUpdate`, `useDelete`.
4. Consumers call hooks directly and use the RQ-native shape (`data`, `isPending`, `mutate`, `mutateAsync`).

### Pattern example

```typescript
// hooks/use-patients.ts
import { patientsAPI } from '@/lib/api'
import { qk } from '@/lib/query-keys'
import { createResourceHooks } from './use-resource'
import type { Patient, PatientCreate, PatientUpdate, PatientSearchParams } from '@/types'

const hooks = createResourceHooks<Patient, Patient[], PatientSearchParams, PatientCreate, PatientUpdate>(
  patientsAPI,
  qk.patients,
)

export const usePatientList = hooks.useList
export const usePatient = hooks.useDetail
export const useCreatePatient = hooks.useCreate
export const useUpdatePatient = hooks.useUpdate
export const useDeletePatient = hooks.useDelete
```

```tsx
// In a component
const { data: patients = [], isPending } = usePatientList()
const createPatient = useCreatePatient()
const updatePatient = useUpdatePatient()

await createPatient.mutateAsync(formData)        // create
await updatePatient.mutateAsync({ id, data })    // update
```

Cache invalidation is automatic: `useCreate/useUpdate/useDelete` invalidate `qk.<resource>.all` on success, and `useUpdate`/`useDelete` also invalidate the affected `detail(id)` entry.

---

## 7. Form Architecture

### Form Tech Stack
- **Schema:** zod
- **Form State:** react-hook-form
- **Resolver:** @hookform/resolvers/zod
- **UI:** Custom form components (Input, Label, Button)

### Form Component Pattern

```tsx
// components/forms/PatientForm.tsx
const patientSchema = z.object({
  first_name: z.string().min(2, 'First name is required'),
  last_name: z.string().min(2, 'Last name is required'),
  date_of_birth: z.string(),
  gender: z.enum(['male', 'female', 'other']),
  phone: z.string().min(10),
  email: z.string().email().optional(),
  address: z.string().min(5),
  // ...
});

type PatientFormData = z.infer<typeof patientSchema>;

export function PatientForm({ onSubmit, initialData }: PatientFormProps) {
  const form = useForm<PatientFormData>({
    resolver: zodResolver(patientSchema),
    defaultValues: initialData,
  });
  
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        {/* Form fields */}
      </form>
    </Form>
  );
}
```

---

## 8. Styling Architecture

### Tailwind CSS Configuration

- **Utility-first** approach với Tailwind CSS 3.4.3
- Custom `tailwind.config.js` cho theme customization
- `class-variance-authority` cho component variants
- `clsx` + `tailwind-merge` cho conditional classes

### Glass Morphism Design System

Hệ thống sử dụng thiết kế glassmorphism xuyên suốt:
- `glass-card.tsx` — Card với hiệu ứng glass
- `animated-card.tsx` — Card với animation (framer-motion)
- Background blur, semi-transparent backgrounds

### Theme Support

- **Theme Provider:** `components/providers/theme-provider.tsx`
- **Theme Toggle:** `components/ui/theme-toggle.tsx`
- Hỗ trợ light/dark mode

---

## 9. Animation System

Sử dụng `framer-motion` cho animations:

| Component | Animation Type |
|-----------|---------------|
| AnimatedBarChart | Bar chart animations |
| AnimatedLineChart | Line chart animations |
| AnimatedPieChart | Pie chart animations |
| AnimatedStatsCard | Counter + fade in |
| AnimatedCard | Hover + entrance animations |
| LoadingSpinner | Spinning animation |
| NotificationSystem | Slide in/out toast |

---

## 10. API Integration

### HTTP Client

- **axios** cho HTTP requests, base URL qua `NEXT_PUBLIC_API_URL`
- `apiClient` — có auth interceptor (tất cả authenticated endpoints)
- `publicClient` — không có auth (chỉ `/public/*`)
- Response interceptor tự **unwrap `StandardResponse` envelope**: caller nhận thẳng `data`, không phải `{ success, data, error_code, message }`
- Khi `success: false`, interceptor throw `ApiError` với `.errorCode` — dùng `getErrorKey(err.errorCode)` + `t()` để hiển thị lỗi bằng ngôn ngữ đang chọn

### Type Generation — `npm run gen:types`

Tất cả entity types được **auto-generate từ backend OpenAPI schema**, không viết tay:

```bash
# Cần backend đang chạy (docker compose up hoặc uvicorn trực tiếp)
npm run gen:types
```

Flow:

1. `curl` fetch `http://localhost:8000/openapi.json` → `/tmp/openapi.json`
2. `openapi-typescript` generate → `src/types/schema.d.ts` (**đừng edit file này**)
3. `src/types/index.ts` re-export clean aliases — **luôn import từ đây**:

```typescript
import type { Patient, PatientCreate, Doctor, Appointment } from '@/types'
```

**Khi nào cần chạy lại `gen:types`:** mỗi khi backend thêm/đổi field, endpoint mới, hoặc schema Pydantic thay đổi. Commit `schema.d.ts` vào git sau khi generate.

`src/types/api.ts` là file cũ (manual), đang được phase out — không thêm type mới vào đó.

---

## 11. Testing Architecture

### Test Framework
- **Jest** + **@testing-library/react**
- **jest-environment-jsdom** cho DOM testing
- **@testing-library/jest-dom** cho custom matchers

### Test Structure
```
__tests__/
├── styling.test.tsx              # Global style tests
├── components/
│   ├── AuthContext.test.tsx       # Auth context tests
│   ├── Sidebar.test.tsx           # Sidebar tests
│   └── UI/
│       └── Card.test.tsx          # Card component tests
└── pages/
    └── LoginPage.test.tsx         # Login page tests
```

### Running Tests
```bash
npm test               # Run all tests
npm run test:watch     # Watch mode
```

---

## 12. Build & Deployment

### Scripts
```json
{
  "dev": "next dev",         # Development server
  "build": "next build",     # Production build
  "start": "next start",     # Production server
  "lint": "next lint",       # ESLint
  "test": "jest",            # Run tests
  "test:watch": "jest --watch"
}
```

### Docker
- **Dev:** `frontend/Dockerfile.dev` — Hot reload, dev mode
- **Prod:** `frontend/Dockerfile.prod` — Multi-stage build, optimized

### Environment Variables
Frontend cần các biến môi trường sau:
```
NEXT_PUBLIC_API_URL=http://localhost:8000    # Backend API URL
NEXT_PUBLIC_APP_NAME=Kimthanh Clinic         # App name
```

---

## 13. Important Conventions

### ✅ DO
- Sử dụng App Router (không dùng Pages Router)
- Mọi data fetching qua custom hooks (`use-*.ts`)
- Forms validate với zod schema TRƯỚC khi submit
- Components tổ chức theo feature domain
- Sử dụng `cn()` utility (clsx + tailwind-merge) cho conditional classes
- Type-safe với TypeScript, tránh `any`
- Notification dùng `react-hot-toast`

### ❌ DON'T
- Không dùng `"use client"` trừ khi thực sự cần (ưu tiên RSC)
- Không fetch API trực tiếp trong components (dùng hooks)
- Không hardcode URLs (dùng environment variables)
- Không viết inline styles (dùng Tailwind)
- Không bỏ qua error handling trong API calls