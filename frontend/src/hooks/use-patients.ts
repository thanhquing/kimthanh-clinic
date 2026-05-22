import { useCrudResource } from './use-crud-resource'
import { patientsAPI } from '@/lib/api'
import { Patient, PatientSearchParams, PatientCreate, PatientUpdate } from '@/types/api'

export function usePatients() {
  const {
    items: patients,
    isLoading,
    error,
    totalCount,
    fetchItems: fetchPatients,
    createItem: createPatient,
    updateItem: updatePatient,
    deleteItem: deletePatient,
    getItemById: getPatientById,
    clearError
  } = useCrudResource<Patient, PatientSearchParams, PatientCreate, PatientUpdate>(
    patientsAPI,
    'patient'
  )

  return {
    patients,
    isLoading,
    error,
    totalCount,
    fetchPatients,
    createPatient,
    updatePatient,
    deletePatient,
    getPatientById,
    clearError
  }
}