'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Users,
  Plus,
  Search,
  Filter,
  MoreHorizontal,
  Edit,
  Trash2,
  Eye,
  UserCheck,
  Monitor
} from 'lucide-react'
import { doctorsAPI } from '@/lib/api'
import DoctorForm from '@/components/forms/DoctorForm'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { formatDate } from '@/lib/utils'
import type { Doctor, DoctorCreate } from '@/types/api'
import toast from 'react-hot-toast'
import { useLanguage } from '@/hooks/use-language'

export default function DoctorsPage() {
  const { t } = useLanguage()
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null)
  const [showEditForm, setShowEditForm] = useState(false)

  useEffect(() => {
    fetchDoctors()
  }, [])

  const fetchDoctors = async () => {
    try {
      setLoading(true)
      const data = await doctorsAPI.getAll()
      setDoctors(data)
    } catch (error) {
      console.error('Failed to fetch doctors:', error)
    } finally {
      setLoading(false)
    }
  }

  const openAddForm = () => setShowAddForm(true)
  const openEditForm = (doctor: Doctor) => { setEditingDoctor(doctor); setShowEditForm(true) }

  const handleCreateOrUpdate = async (data: DoctorCreate | Partial<DoctorCreate>) => {
    try {
      if (editingDoctor) {
        const updated = await doctorsAPI.update(editingDoctor.id, data)
        setDoctors(prev => prev.map(d => d.id === editingDoctor.id ? updated : d))
        setShowEditForm(false)
        setEditingDoctor(null)
      } else {
        const created = await doctorsAPI.create(data as DoctorCreate)
        setDoctors(prev => [created, ...prev])
        setShowAddForm(false)
      }
    } catch (e) {
      console.error(e)
    }
  }

  const filteredDoctors = doctors.filter(doctor =>
    doctor?.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    doctor?.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    doctor.specialization.toLowerCase().includes(searchTerm.toLowerCase()) ||
    doctor.email.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'inactive':
        return 'bg-red-100 text-red-800';
      case 'on_leave':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="loading-spinner w-12 h-12 mx-auto mb-4"></div>
          <p className="text-gray-600">{t('common.loading')}</p>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{t('doctors.title')}</h1>
            <p className="text-gray-600">{t('doctors.subtitle')}</p>
          </div>
          <Button className="flex items-center space-x-2" onClick={openAddForm}>
            <Plus className="w-4 h-4" />
            <span>{t('doctors.addNew')}</span>
          </Button>
        </div>

        {/* Search and Filters */}
        <Card>
          <CardHeader>
            <CardTitle>{t('doctors.searchFilter')}</CardTitle>
            <CardDescription>{t('doctors.searchFilterDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder={t('doctors.searchPlaceholder')}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Button variant="outline" className="flex items-center space-x-2">
                <Filter className="w-4 h-4" />
                <span>{t('doctors.filters')}</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Doctors List */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>{t('doctors.allDoctors')}</CardTitle>
                <CardDescription>
                  {filteredDoctors.length} {t('doctors.ofDoctors')} {doctors.length} {t('doctors.title').toLowerCase()}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 font-medium text-gray-900">{t('doctors.doctor')}</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-900">{t('doctors.id')}</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-900">{t('doctors.specialization')}</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-900">{t('doctors.contact')}</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-900">{t('doctors.status')}</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-900">{t('doctors.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDoctors.map((doctor) => (
                    <tr key={doctor.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-4 px-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                            <UserCheck className="w-5 h-5 text-blue-600" />
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">
                              Dr. {doctor.first_name + ' ' + doctor.last_name}
                            </p>
                            <p className="text-sm text-gray-500">{doctor.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <Badge variant="secondary">{doctor.id}</Badge>
                      </td>
                      <td className="py-4 px-4">
                        <p className="text-gray-900">{doctor.specialization}</p>
                        <p className="text-sm text-gray-500">{doctor.qualification}</p>
                      </td>
                      <td className="py-4 px-4">
                        <p className="text-gray-900">{doctor.phone}</p>
                      </td>
                      <td className="py-4 px-4">
                        <Badge className={doctor.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                          {doctor.is_active ? 'active' : 'inactive'}
                        </Badge>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center space-x-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            title="Xem màn hình chờ"
                            onClick={() => window.open(`/display/${doctor.id}`, '_blank')}
                          >
                            <Monitor className="w-4 h-4 text-blue-600" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => openEditForm(doctor)}>
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => openEditForm(doctor)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => { }}>
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filteredDoctors.length === 0 && (
              <div className="text-center py-12">
                <UserCheck className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">{t('doctors.noDoctors')}</h3>
                <p className="text-gray-600">
                  {searchTerm ? t('doctors.tryAdjusting') : t('doctors.getStarted')}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add Dialog */}
      <Dialog open={showAddForm} onOpenChange={setShowAddForm}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('doctors.addTitle')}</DialogTitle>
          </DialogHeader>
          <DoctorForm
            onDoctorAdded={handleCreateOrUpdate}
            onCancel={() => setShowAddForm(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={showEditForm} onOpenChange={setShowEditForm}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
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
    </>
  )
}
