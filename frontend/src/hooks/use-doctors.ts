import { doctorsAPI } from '@/lib/api'
import { qk } from '@/lib/query-keys'
import type {
  Doctor,
  DoctorCreate,
  DoctorUpdate,
  DoctorSearchParams,
} from '@/types/api'
import { createResourceHooks } from './use-resource'

const hooks = createResourceHooks<Doctor, Doctor[], DoctorSearchParams, DoctorCreate, DoctorUpdate>(
  doctorsAPI,
  qk.doctors,
)

export const useDoctorList = hooks.useList
export const useDoctor = hooks.useDetail
export const useCreateDoctor = hooks.useCreate
export const useUpdateDoctor = hooks.useUpdate
export const useDeleteDoctor = hooks.useDelete
