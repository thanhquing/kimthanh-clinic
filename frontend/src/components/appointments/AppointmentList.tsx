"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Appointment, AppointmentCreate, AppointmentUpdate } from '@/types/api';
import {
  useAppointmentList,
  useCreateAppointment,
  useDeleteAppointment,
  useUpdateAppointment,
} from '@/hooks/use-appointments';
import { usePatientList } from '@/hooks/use-patients';
import { useDoctorList } from '@/hooks/use-doctors';
import AppointmentForm from '@/components/forms/AppointmentForm';
import toast from 'react-hot-toast';
import { useLanguage } from '@/hooks/use-language';

interface AppointmentListProps {
  appointments?: Appointment[];
}

export default function AppointmentList({ appointments: initialAppointments }: AppointmentListProps) {
  const { t } = useLanguage();
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);
  const [showEditForm, setShowEditForm] = useState(false);

  const listQuery = useAppointmentList(undefined, { enabled: !initialAppointments });
  const appointments = initialAppointments ?? listQuery.data ?? [];
  const loading = !initialAppointments && listQuery.isPending;

  const { data: patients = [] } = usePatientList();
  const { data: doctors = [] } = useDoctorList();

  const createAppointment = useCreateAppointment();
  const updateAppointment = useUpdateAppointment();
  const deleteAppointment = useDeleteAppointment();

  const handleCreateOrUpdate = async (appointmentData: AppointmentCreate | AppointmentUpdate) => {
    try {
      if (editingAppointment) {
        await updateAppointment.mutateAsync({
          id: editingAppointment.id,
          data: appointmentData as AppointmentUpdate,
        });
        setShowEditForm(false);
        setEditingAppointment(null);
        toast.success(t('appointments.msgUpdateSuccess'));
      } else {
        await createAppointment.mutateAsync(appointmentData as AppointmentCreate);
        setShowAddForm(false);
        toast.success(t('appointments.msgAddSuccess'));
      }
    } catch {
      // Provider onError handles toast.
    }
  };

  const handleDeleteAppointment = async (appointmentId: string | number) => {
    if (!confirm(t('appointments.msgConfirmDelete'))) return;
    try {
      await deleteAppointment.mutateAsync(appointmentId);
      toast.success(t('appointments.msgDeleteSuccess'));
    } catch {
      // Provider onError handles toast.
    }
  };

  const openEditForm = (appointment: Appointment) => {
    setEditingAppointment(appointment);
    setShowEditForm(true);
  };

  const openAddForm = () => {
    setShowAddForm(true);
  };

  const getPatientName = (patientId: string | number) => {
    const patient = patients.find(p => String(p.id) === String(patientId));
    return patient ? `${patient.first_name} ${patient.last_name}` : `${t('appointments.patient')} ${patientId}`;
  };

  const getDoctorName = (doctorId: string | number) => {
    const doctor = doctors.find(d => String(d.id) === String(doctorId));
    return doctor ? `${doctor.first_name} ${doctor.last_name}` : `${t('appointments.doctor')} ${doctorId}`;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>{t('appointments.title')}</CardTitle>
          <Button 
            className="flex items-center gap-2"
            onClick={openAddForm}
          >
            <span>➕</span> {t('appointments.addNew')}
          </Button>
        </div>

      </CardHeader>
      <CardContent>
        {loading && appointments.length === 0 ? (
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <div className="loading-spinner w-12 h-12 mx-auto mb-4"></div>
              <p className="text-gray-600">{t('common.loadingAppointments')}</p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('appointments.patient')}</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('appointments.doctor')}</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('appointments.date')}</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('appointments.duration')}</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('appointments.reason')}</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('appointments.status')}</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('patients.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {appointments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-gray-500">
                      {t('appointments.noAppointments')}
                    </td>
                  </tr>
                ) : (
                  appointments.map((appointment) => (
                    <tr key={appointment.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-4 px-4">
                        <div>
                          <p className="font-medium text-gray-900">{getPatientName(appointment.patient_id)}</p>
                          <p className="text-sm text-gray-500">{appointment.patient_id}</p>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <div>
                          <p className="font-medium text-gray-900">{getDoctorName(appointment.doctor_id)}</p>
                          <p className="text-sm text-gray-500">{appointment.doctor_id}</p>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <div>
                          <p className="font-medium text-gray-900">
                            {new Date(appointment.scheduled_datetime).toLocaleDateString()}
                          </p>
                          <p className="text-sm text-gray-500">{new Date(appointment.scheduled_datetime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-sm text-gray-900">{appointment.duration_minutes} {t('appointments.min')}</span>
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-sm text-gray-900">{appointment.reason}</span>
                      </td>
                      <td className="py-4 px-4">
                        <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                          appointment.status === 'completed' ? 'bg-green-100 text-green-800' :
                          appointment.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                          appointment.status === 'in_progress' ? 'bg-blue-100 text-blue-800' :
                          'bg-yellow-100 text-yellow-800'
                        }`}>
                          {t(`appointments.${appointment.status}`)}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center space-x-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditForm(appointment)}
                          >
                            {t('common.edit')}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteAppointment(appointment.id)}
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
            <DialogTitle>{t('appointments.addTitle')}</DialogTitle>
          </DialogHeader>
          <AppointmentForm 
            patients={patients}
            doctors={doctors}
            onAppointmentAdded={handleCreateOrUpdate}
            onCancel={() => setShowAddForm(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={showEditForm} onOpenChange={setShowEditForm}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('appointments.editTitle')}</DialogTitle>
          </DialogHeader>
          {editingAppointment && (
            <AppointmentForm 
              appointment={editingAppointment}
              patients={patients}
              doctors={doctors}
              onAppointmentAdded={handleCreateOrUpdate}
              onCancel={() => setShowEditForm(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
