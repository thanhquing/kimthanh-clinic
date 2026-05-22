import { useState, useEffect, useCallback } from 'react'
import { patientsAPI } from '@/lib/api'
import { Patient, PatientSearchParams, PatientCreate, PatientUpdate } from '@/types/api'

interface PatientsState {
  patients: Patient[]
  isLoading: boolean
  error: string | null
  totalCount: number
}

export function usePatients() {
  const [state, setState] = useState<PatientsState>({
    patients: [],
    isLoading: false,
    error: null,
    totalCount: 0
  })

  const fetchPatients = useCallback(async (params?: PatientSearchParams) => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }))
      const data = await patientsAPI.getAll(params)
      setState({
        patients: data,
        isLoading: false,
        error: null,
        totalCount: data.length
      })
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch patients'
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: message
      }))
    }
  }, [])

  const createPatient = useCallback(async (patientData: PatientCreate) => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }))
      
      const newPatient = await patientsAPI.create(patientData)
      
      setState(prev => ({
        ...prev,
        patients: [...prev.patients, newPatient],
        isLoading: false,
        totalCount: prev.totalCount + 1
      }))
      
      return newPatient
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to create patient'
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: message
      }))
      throw error
    }
  }, [])

  const updatePatient = useCallback(async (id: string, patientData: PatientUpdate) => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }))
      
      const updatedPatient = await patientsAPI.update(id, patientData)
      
      setState(prev => ({
        ...prev,
        patients: prev.patients.map(patient => 
          String(patient.id) === String(id) ? updatedPatient : patient
        ),
        isLoading: false
      }))
      
      return updatedPatient
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to update patient'
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: message
      }))
      throw error
    }
  }, [])

  const deletePatient = useCallback(async (id: string) => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }))
      
      await patientsAPI.delete(id)
      
      setState(prev => ({
        ...prev,
        patients: prev.patients.filter(patient => String(patient.id) !== String(id)),
        isLoading: false,
        totalCount: prev.totalCount - 1
      }))
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to delete patient'
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: message
      }))
      throw error
    }
  }, [])

  const getPatientById = useCallback(async (id: string) => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }))
      
      const patient = await patientsAPI.getById(id)
      
      setState(prev => ({ ...prev, isLoading: false }))
      
      return patient
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch patient'
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: message
      }))
      throw error
    }
  }, [])

  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }))
  }, [])

  // Load patients on mount
  useEffect(() => {
    fetchPatients()
  }, [fetchPatients])

  return {
    ...state,
    fetchPatients,
    createPatient,
    updatePatient,
    deletePatient,
    getPatientById,
    clearError
  }
}