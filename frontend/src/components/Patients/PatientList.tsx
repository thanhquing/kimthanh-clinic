"use client";

import React, { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import PatientForm from "@/components/forms/PatientForm";
import { useCreatePatient, usePatientList, useUpdatePatient } from "@/hooks/use-patients";
import {
  Users,
  Search,
  Plus,
  Filter,
  Phone,
  Mail,
  Calendar,
} from "lucide-react";

import type { Patient, PatientCreate, PatientUpdate } from '@/types/api';
import { useLanguage } from '@/hooks/use-language';

const PatientList = React.memo(function PatientList() {
  const { t } = useLanguage();
  const [searchTerm, setSearchTerm] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [showEditForm, setShowEditForm] = useState(false);

  const { data: patients = [], isPending: loading } = usePatientList();
  const createPatient = useCreatePatient();
  const updatePatient = useUpdatePatient();

  const openAddForm = () => setShowAddForm(true);
  const openEditForm = (p: Patient) => { setEditingPatient(p); setShowEditForm(true); };

  const handleCreateOrUpdate = async (data: PatientCreate | PatientUpdate) => {
    if (editingPatient) {
      await updatePatient.mutateAsync({ id: editingPatient.id, data });
      setShowEditForm(false);
      setEditingPatient(null);
    } else {
      await createPatient.mutateAsync(data as PatientCreate);
      setShowAddForm(false);
    }
  };

  const filteredPatients = useMemo(
    () =>
      patients.filter((p) => {
        const q = searchTerm.toLowerCase();
        return (
          `${p.first_name} ${p.last_name}`.toLowerCase().includes(q) ||
          (p.email?.toLowerCase() || '').includes(q)
        );
      }),
    [patients, searchTerm],
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">{t('common.loadingPatients')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('patients.title')}</h1>
          <p className="text-gray-600">{t('patients.subtitle')}</p>
        </div>
        <Button className="flex items-center gap-2" onClick={openAddForm}>
          <Plus className="w-4 h-4" />
          {t('patients.addNew')}
        </Button>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <Input
            placeholder={t('patients.search')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button variant="outline" className="flex items-center gap-2">
          <Filter className="w-4 h-4" />
          {t('common.filters')}
        </Button>
      </div>

      {/* Patient List */}
      <div className="grid gap-4">
        {filteredPatients.map((patient) => (
          <Card key={patient.id} className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <Users className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">{patient.first_name} {patient.last_name}</h3>
                  <div className="flex items-center gap-4 text-sm text-gray-600">
                    <span className="flex items-center gap-1">
                      <Mail className="w-3 h-3" />
                      {patient.email}
                    </span>
                    <span className="flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      {patient.phone}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {t('patients.dobPrefix')}{' '}
                      {patient.date_of_birth
                        ? typeof patient.date_of_birth === 'string'
                          ? patient.date_of_birth.split('T')[0]
                          : new Date(patient.date_of_birth).toLocaleDateString('vi-VN')
                        : ''}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => openEditForm(patient)}>{t('common.edit')}</Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {filteredPatients.length === 0 && (
        <div className="text-center py-12">
          <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">{t('patients.noPatients')}</h3>
          <p className="text-gray-600">{t('patients.adjustSearch')}</p>
        </div>
      )}

      {/* Add Dialog */}
      <Dialog open={showAddForm} onOpenChange={setShowAddForm}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('patients.addNewTitle')}</DialogTitle>
          </DialogHeader>
          <PatientForm 
            onPatientAdded={handleCreateOrUpdate}
            onCancel={() => setShowAddForm(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={showEditForm} onOpenChange={setShowEditForm}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('patients.editTitle')}</DialogTitle>
          </DialogHeader>
          {editingPatient && (
            <PatientForm 
              patient={editingPatient}
              onPatientAdded={handleCreateOrUpdate}
              onCancel={() => setShowEditForm(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
});

export default PatientList;
