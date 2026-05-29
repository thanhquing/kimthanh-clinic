import { useState } from "react";
import { useCreateBill } from "@/hooks/use-bills";
import { Card } from "@/components/ui/card";
import { Patient, BillCreate, BillItemCreate } from '@/types/api';

export default function BillForm({ onBillAdded, patients }: { onBillAdded?: () => void; patients: Patient[] }) {
  const createBill = useCreateBill();
  const [form, setForm] = useState({
    patient_id: "",
    subtotal: 0,
    notes: "",
    due_date: ""
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm({
      ...form,
      [name]: name === 'subtotal' ? Number(value) : value,
    });
  };

  const handlePatientChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setForm({
      ...form,
      patient_id: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const billItem: BillItemCreate = {
      item_name: 'Consultation',
      quantity: 1,
      unit_price: form.subtotal,
      total_price: form.subtotal,
    };
    const billData: BillCreate = {
      patient_id: Number(form.patient_id),
      bill_date: now,
      due_date: new Date(form.due_date).toISOString(),
      subtotal: form.subtotal,
      tax_amount: 0,
      discount_amount: 0,
      total_amount: form.subtotal,
      notes: form.notes || undefined,
      bill_items: [billItem],
    };
    await createBill.mutateAsync(billData);
    setForm({
      patient_id: "",
      subtotal: 0,
      notes: "",
      due_date: ""
    });
    if (onBillAdded) onBillAdded();
  };

  return (
    <Card className="max-w-lg mx-auto mb-8">
      <h2 className="text-2xl font-extrabold text-emerald-700 mb-6 text-center tracking-tight">Add Bill</h2>
      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <label className="font-bold text-emerald-700 text-lg">Patient</label>
          <select name="patient_id" value={form.patient_id} onChange={handlePatientChange} required>
            <option value="">Select Patient</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>{p.first_name} {p.last_name}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label className="font-bold text-emerald-700 text-lg">Amount</label>
          <input name="subtotal" type="number" value={form.subtotal} onChange={handleChange} required />
        </div>
        <div className="flex flex-col gap-2">
          <label className="font-bold text-emerald-700 text-lg">Notes</label>
          <input name="notes" value={form.notes} onChange={handleChange} />
        </div>
        <div className="flex flex-col gap-2">
          <label className="font-bold text-emerald-700 text-lg">Due Date</label>
          <input name="due_date" type="date" value={form.due_date} onChange={handleChange} required />
        </div>
        <button type="submit" className="mt-4 w-full flex items-center justify-center gap-2 text-lg">
          <span>➕</span> Add Bill
        </button>
      </form>
    </Card>
  );
}