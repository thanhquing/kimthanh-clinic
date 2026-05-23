import { appointmentsAPI } from '@/lib/api'
import { qk } from '@/lib/query-keys'
import type {
  Appointment,
  AppointmentCreate,
  AppointmentUpdate,
  AppointmentSearchParams,
} from '@/types/api'
import { createResourceHooks } from './use-resource'

const hooks = createResourceHooks<
  Appointment,
  Appointment[],
  AppointmentSearchParams,
  AppointmentCreate,
  AppointmentUpdate
>(appointmentsAPI, qk.appointments)

export const useAppointmentList = hooks.useList
export const useAppointment = hooks.useDetail
export const useCreateAppointment = hooks.useCreate
export const useUpdateAppointment = hooks.useUpdate
export const useDeleteAppointment = hooks.useDelete
