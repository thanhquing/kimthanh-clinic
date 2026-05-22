import { useCrudResource } from './use-crud-resource'
import { doctorsAPI } from '@/lib/api'
import { Doctor, DoctorSearchParams, DoctorCreate, DoctorUpdate } from '@/types/api'

export function useDoctors() {
  const {
    items: doctors,
    isLoading,
    error,
    totalCount,
    fetchItems: fetchDoctors,
    createItem: createDoctor,
    updateItem: updateDoctor,
    deleteItem: deleteDoctor,
    getItemById: getDoctorById,
    clearError
  } = useCrudResource<Doctor, DoctorSearchParams, DoctorCreate, DoctorUpdate>(
    doctorsAPI,
    'doctor'
  )

  return {
    doctors,
    isLoading,
    error,
    totalCount,
    fetchDoctors,
    createDoctor,
    updateDoctor,
    deleteDoctor,
    getDoctorById,
    clearError
  }
}