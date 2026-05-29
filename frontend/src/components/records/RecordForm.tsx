"use client";

import { useState } from "react";
import { useCreateRecord } from "@/hooks/use-records";
import { Card } from "@/components/ui/card";
import { Patient, Doctor, RecordCreate } from '@/types/api';
import { useLanguage } from '@/hooks/use-language';

export default function RecordForm({ onRecordAdded, patients = [], doctors = [] }: { onRecordAdded?: () => void; patients?: Patient[]; doctors?: Doctor[] }) {
  const createRecord = useCreateRecord();
  const { t } = useLanguage();
  const [form, setForm] = useState({
    patient_id: "",
    doctor_id: "",
    visit_date: "",
    chief_complaint: "",
    diagnosis: "",
    treatment_plan: "",
    prescription_notes: "",
    notes: ""
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm({
      ...form,
      [name]: value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await createRecord.mutateAsync({
      ...form,
      patient_id: Number(form.patient_id),
      doctor_id: Number(form.doctor_id),
    } as RecordCreate);
    setForm({ patient_id: "", doctor_id: "", visit_date: "", chief_complaint: "", diagnosis: "", treatment_plan: "", prescription_notes: "", notes: "" });
    onRecordAdded?.();
  };

  return (
    <Card className="max-w-lg mb-8">
      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <label className="font-bold text-emerald-700 text-lg">{t('billing.patient')}</label>
          <select
            name="patient_id"
            value={form.patient_id}
            onChange={handleChange}
            required
          >
            <option value="">{t('appointments.selectPatient')}</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>{`${p.first_name} ${p.last_name}`}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label className="font-bold text-emerald-700 text-lg">{t('appointments.doctor')}</label>
          <select
            name="doctor_id"
            value={form.doctor_id}
            onChange={handleChange}
            required
          >
            <option value="">{t('appointments.selectDoctor')}</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>{`${d.first_name} ${d.last_name}`}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label className="font-bold text-emerald-700 text-lg">{t('records.visitDate')}</label>
          <input
            name="visit_date"
            type="date"
            value={form.visit_date}
            onChange={handleChange}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <label className="font-bold text-emerald-700 text-lg">{t('records.chiefComplaint')}</label>
          <input
            name="chief_complaint"
            value={form.chief_complaint}
            onChange={handleChange}
            required
            placeholder="e.g. Headache"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label className="font-bold text-emerald-700 text-lg">{t('records.diagnosis')}</label>
          <input
            name="diagnosis"
            value={form.diagnosis}
            onChange={handleChange}
            required
            placeholder="e.g. Migraine"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label className="font-bold text-emerald-700 text-lg">{t('records.treatmentPlan')}</label>
          <input
            name="treatment_plan"
            value={form.treatment_plan}
            onChange={handleChange}
            placeholder="e.g. Rest, hydration, medication"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label className="font-bold text-emerald-700 text-lg">{t('records.prescription')}</label>
          <input
            name="prescription_notes"
            value={form.prescription_notes}
            onChange={handleChange}
            placeholder="e.g. Paracetamol 500mg"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label className="font-bold text-emerald-700 text-lg">{t('records.notes')}</label>
          <input
            name="notes"
            value={form.notes}
            onChange={handleChange}
            placeholder="e.g. Follow up in 2 weeks"
          />
        </div>
        <button type="submit" className="mt-4 w-full flex items-center justify-center gap-2 text-lg">
          <span>➕</span> {t('records.addRecord')}
        </button>
      </form>
    </Card>
  );
} 