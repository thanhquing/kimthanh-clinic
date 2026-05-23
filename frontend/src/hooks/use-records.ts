import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { recordsAPI } from '@/lib/api'
import { qk } from '@/lib/query-keys'
import type { MedicalRecord, RecordCreate } from '@/types/api'

export function usePatientRecords(patientId: string | number | undefined | null) {
  return useQuery<MedicalRecord[]>({
    queryKey: patientId != null ? qk.records.byPatient(patientId) : ['__disabled__'],
    queryFn: () => recordsAPI.getByPatientId(String(patientId)),
    enabled: patientId != null,
  })
}

export function useCreateRecord() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: RecordCreate) => recordsAPI.create(data),
    onSuccess: (_result, variables) => {
      qc.invalidateQueries({ queryKey: qk.records.byPatient(variables.patient_id) })
      qc.invalidateQueries({ queryKey: qk.records.all })
    },
  })
}
