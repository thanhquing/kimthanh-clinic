"use client";

import { MedicalRecord } from '@/types/api';
import { useLanguage } from '@/hooks/use-language';

export default function RecordList({ records }: { records: MedicalRecord[] }) {
  const { t } = useLanguage();
  return (
    <table>
      <thead>
        <tr>
          <th>{t('records.patientId')}</th>
          <th>{t('records.doctorId')}</th>
          <th>{t('records.diagnosis')}</th>
          <th>{t('records.prescription')}</th>
          <th>{t('records.visitDate')}</th>
        </tr>
      </thead>
      <tbody>
        {records.map((r) => (
          <tr key={r.id}>
            <td>{r.patient_id}</td>
            <td>{r.doctor_id}</td>
            <td>{r.diagnosis}</td>
            <td>{r.prescription_notes}</td>
            <td>{r.visit_date}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
} 