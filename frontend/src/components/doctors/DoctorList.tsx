"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Doctor, DoctorCreate, DoctorUpdate } from '@/types/api';
import {
  useCreateDoctor,
  useDeleteDoctor,
  useDoctorList,
  useUpdateDoctor,
} from '@/hooks/use-doctors';
import DoctorForm from '@/components/forms/DoctorForm';
import toast from 'react-hot-toast';
import { useLanguage } from '@/hooks/use-language';

interface DoctorListProps {
  doctors?: Doctor[];
}

export default function DoctorList({ doctors: initialDoctors }: DoctorListProps) {
  const { t } = useLanguage();
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [showEditForm, setShowEditForm] = useState(false);

  const listQuery = useDoctorList(undefined, { enabled: !initialDoctors });
  const doctors = initialDoctors ?? listQuery.data ?? [];
  const loading = !initialDoctors && listQuery.isPending;

  const createDoctor = useCreateDoctor();
  const updateDoctor = useUpdateDoctor();
  const deleteDoctor = useDeleteDoctor();

  const handleCreateOrUpdate = async (doctorData: DoctorCreate | DoctorUpdate) => {
    try {
      if (editingDoctor) {
        await updateDoctor.mutateAsync({ id: editingDoctor.id, data: doctorData as DoctorUpdate });
        setShowEditForm(false);
        setEditingDoctor(null);
        toast.success(t('doctors.msgUpdateSuccess'));
      } else {
        await createDoctor.mutateAsync(doctorData as DoctorCreate);
        setShowAddForm(false);
        toast.success(t('doctors.msgAddSuccess'));
      }
    } catch {
      // Provider-level mutation onError already shows toast.
    }
  };

  const handleDeleteDoctor = async (doctorId: string | number) => {
    if (!confirm(t('doctors.msgConfirmDelete'))) return;
    try {
      await deleteDoctor.mutateAsync(doctorId);
      toast.success(t('doctors.msgDeleteSuccess'));
    } catch {
      // Provider-level handler shows toast.
    }
  };

  const openEditForm = (doctor: Doctor) => {
    setEditingDoctor(doctor);
    setShowEditForm(true);
  };

  const openAddForm = () => {
    setShowAddForm(true);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>{t('doctors.title')}</CardTitle>
          <Button 
            className="flex items-center gap-2"
            onClick={openAddForm}
          >
            <span>➕</span> {t('doctors.addNew')}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading && doctors.length === 0 ? (
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <div className="loading-spinner w-12 h-12 mx-auto mb-4"></div>
              <p className="text-gray-600">{t('common.loadingDoctors')}</p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('doctors.name')}</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('doctors.specialization')}</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('patients.phone')}</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('patients.email')}</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('doctors.status')}</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('patients.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {doctors.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-gray-500">
                      {t('doctors.noDoctors')}
                    </td>
                  </tr>
                ) : (
                  doctors.map((doctor) => (
                    <tr key={doctor.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-4 px-4 font-medium text-gray-900">{`${doctor.first_name} ${doctor.last_name}`}</td>
                      <td className="py-4 px-4 text-gray-600">{doctor.specialization}</td>
                      <td className="py-4 px-4 text-gray-600">{doctor.phone}</td>
                      <td className="py-4 px-4 text-gray-600">{doctor.email}</td>
                      <td className="py-4 px-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                          doctor.is_active 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {doctor.is_active ? t('common.active') : t('common.inactive')}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditForm(doctor)}
                          >
                            {t('common.edit')}
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleDeleteDoctor(doctor.id)}
                          >
                            {t('common.delete')}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>

      {/* Add Dialog */}
      <Dialog open={showAddForm} onOpenChange={setShowAddForm}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('doctors.addNew')}</DialogTitle>
          </DialogHeader>
          <DoctorForm 
            onDoctorAdded={handleCreateOrUpdate}
            onCancel={() => setShowAddForm(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={showEditForm} onOpenChange={setShowEditForm}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('doctors.editTitle')}</DialogTitle>
          </DialogHeader>
          {editingDoctor && (
            <DoctorForm 
              doctor={editingDoctor}
              onDoctorAdded={handleCreateOrUpdate}
              onCancel={() => setShowEditForm(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
