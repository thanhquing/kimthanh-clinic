"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Bill, BillCreate, BillUpdate } from '@/types/api';
import {
  useBillList,
  useCreateBill,
  useDeleteBill,
  useUpdateBill,
} from '@/hooks/use-bills';
import { usePatientList } from '@/hooks/use-patients';
import BillForm from '@/components/forms/BillForm';
import toast from 'react-hot-toast';
import { useLanguage } from '@/hooks/use-language';

interface BillListProps {
  bills?: Bill[];
}

export default function BillList({ bills: initialBills }: BillListProps) {
  const { t } = useLanguage();
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [showEditForm, setShowEditForm] = useState(false);

  const listQuery = useBillList(undefined, { enabled: !initialBills });
  const bills = initialBills ?? listQuery.data ?? [];
  const loading = !initialBills && listQuery.isPending;

  const { data: patients = [] } = usePatientList();
  const createBill = useCreateBill();
  const updateBill = useUpdateBill();
  const deleteBill = useDeleteBill();

  const handleCreateOrUpdate = async (billData: BillCreate | BillUpdate) => {
    try {
      if (editingBill) {
        await updateBill.mutateAsync({ id: editingBill.id, data: billData as BillUpdate });
        setShowEditForm(false);
        setEditingBill(null);
        toast.success(t('billing.msgUpdateSuccess'));
      } else {
        await createBill.mutateAsync(billData as BillCreate);
        setShowAddForm(false);
        toast.success(t('billing.msgAddSuccess'));
      }
    } catch {
      // Provider onError handles toast.
    }
  };

  const handleDeleteBill = async (billId: string | number) => {
    if (!confirm(t('billing.msgConfirmDelete'))) return;
    try {
      await deleteBill.mutateAsync(billId);
      toast.success(t('billing.msgDeleteSuccess'));
    } catch {
      // Provider onError handles toast.
    }
  };

  const openEditForm = (bill: Bill) => {
    setEditingBill(bill);
    setShowEditForm(true);
  };

  const openAddForm = () => {
    setShowAddForm(true);
  };

  const getPatientName = (patientId: string | number) => {
    const patient = patients.find(p => String(p.id) === String(patientId));
    return patient ? `${patient.first_name} ${patient.last_name}` : `${t('billing.patient')} ${patientId}`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'paid': return 'bg-green-100 text-green-800';
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'overdue': return 'bg-red-100 text-red-800';
      case 'cancelled': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>{t('billing.title')}</CardTitle>
          <Button 
            className="flex items-center gap-2"
            onClick={openAddForm}
          >
            <span>➕</span> {t('billing.addBill')}
          </Button>
        </div>

      </CardHeader>
      <CardContent>
        {loading && bills.length === 0 ? (
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <div className="loading-spinner w-12 h-12 mx-auto mb-4"></div>
              <p className="text-gray-600">{t('common.loadingBills')}</p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('billing.patient')}</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('billing.amount')}</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('billing.date')}</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('appointments.status')}</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('billing.description')}</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-900">{t('patients.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {bills.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-gray-500">
                      {t('billing.noBills')}
                    </td>
                  </tr>
                ) : (
                  bills.map((bill) => (
                    <tr key={bill.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-4 px-4">
                        <div>
                          <p className="font-medium text-gray-900">{getPatientName(bill.patient_id)}</p>
                          <p className="text-sm text-gray-500">{bill.bill_id}</p>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <span className="font-medium text-gray-900">${bill.total_amount.toFixed(2)}</span>
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-sm text-gray-900">
                          {new Date(bill.bill_date).toLocaleDateString()}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                          bill.payment_status === 'paid' ? 'bg-green-100 text-green-800' :
                          bill.payment_status === 'cancelled' ? 'bg-red-100 text-red-800' :
                          bill.payment_status === 'partial' ? 'bg-orange-100 text-orange-800' :
                          'bg-yellow-100 text-yellow-800'
                        }`}>
                          {bill.payment_status}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-sm text-gray-900">{bill.notes || '—'}</span>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center space-x-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditForm(bill)}
                          >
                            {t('common.edit')}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteBill(bill.id)}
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
            <DialogTitle>{t('billing.addNew')}</DialogTitle>
          </DialogHeader>
          <BillForm 
            patients={patients}
            onBillAdded={handleCreateOrUpdate}
            onCancel={() => setShowAddForm(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={showEditForm} onOpenChange={setShowEditForm}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('billing.editTitle')}</DialogTitle>
          </DialogHeader>
          {editingBill && (
            <BillForm 
              bill={editingBill}
              patients={patients}
              onBillAdded={handleCreateOrUpdate}
              onCancel={() => setShowEditForm(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
} 