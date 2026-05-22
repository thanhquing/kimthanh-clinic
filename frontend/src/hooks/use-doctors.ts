import { useState, useEffect, useCallback } from 'react'
import { doctorsAPI } from '@/lib/api'
import { Doctor, DoctorSearchParams, DoctorCreate, DoctorUpdate } from '@/types/api'

interface DoctorsState {
  doctors: Doctor[]
  isLoading: boolean
  error: string | null
  totalCount: number
}

export function useDoctors() {
  const [state, setState] = useState<DoctorsState>({
    doctors: [],
    isLoading: false,
    error: null,
    totalCount: 0
  })

  const fetchDoctors = useCallback(async (params?: DoctorSearchParams) => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }))
      const data = await doctorsAPI.getAll(params)
      setState({
        doctors: data,
        isLoading: false,
        error: null,
        totalCount: data.length
      })
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch doctors'
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: message
      }))
    }
  }, [])

  const createDoctor = useCallback(async (doctorData: DoctorCreate) => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }))
      
      const newDoctor = await doctorsAPI.create(doctorData)
      
      setState(prev => ({
        ...prev,
        doctors: [...prev.doctors, newDoctor],
        isLoading: false,
        totalCount: prev.totalCount + 1
      }))
      
      return newDoctor
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to create doctor'
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: message
      }))
      throw error
    }
  }, [])

  const updateDoctor = useCallback(async (id: string, doctorData: DoctorUpdate) => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }))
      
      const updatedDoctor = await doctorsAPI.update(id, doctorData)
      
      setState(prev => ({
        ...prev,
        doctors: prev.doctors.map(doctor => 
          String(doctor.id) === String(id) ? updatedDoctor : doctor
        ),
        isLoading: false
      }))
      
      return updatedDoctor
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to update doctor'
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: message
      }))
      throw error
    }
  }, [])

  const deleteDoctor = useCallback(async (id: string) => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }))
      
      await doctorsAPI.delete(id)
      
      setState(prev => ({
        ...prev,
        doctors: prev.doctors.filter(doctor => String(doctor.id) !== String(id)),
        isLoading: false,
        totalCount: prev.totalCount - 1
      }))
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to delete doctor'
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: message
      }))
      throw error
    }
  }, [])

  const getDoctorById = useCallback(async (id: string) => {
    try {
      setState(prev => ({ ...prev, isLoading: true, error: null }))
      
      const doctor = await doctorsAPI.getById(id)
      
      setState(prev => ({ ...prev, isLoading: false }))
      
      return doctor
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to fetch doctor'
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

  // Load doctors on mount
  useEffect(() => {
    fetchDoctors()
  }, [fetchDoctors])

  return {
    ...state,
    fetchDoctors,
    createDoctor,
    updateDoctor,
    deleteDoctor,
    getDoctorById,
    clearError
  }
}