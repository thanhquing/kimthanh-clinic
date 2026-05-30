import { useQuery } from '@tanstack/react-query'
import { patientsAPI, type PatientStats } from '@/lib/api'
import { qk } from '@/lib/query-keys'
import type {
  Patient,
  PatientCreate,
  PatientUpdate,
  PatientSearchParams,
} from '@/types/api'
import { createResourceHooks } from './use-resource'

const hooks = createResourceHooks<Patient, Patient[], PatientSearchParams, PatientCreate, PatientUpdate>(
  patientsAPI,
  qk.patients,
)

export const usePatientList = hooks.useList
export const usePatient = hooks.useDetail
export const useCreatePatient = hooks.useCreate
export const useUpdatePatient = hooks.useUpdate
export const useDeletePatient = hooks.useDelete

export function usePatientStats() {
  return useQuery<PatientStats>({
    queryKey: qk.patients.stats,
    queryFn: () => patientsAPI.getStats(),
    staleTime: 60_000,
  })
}
