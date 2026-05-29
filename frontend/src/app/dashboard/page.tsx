'use client'

import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'
import { vi } from 'date-fns/locale'
import {
  Users, Stethoscope, CalendarCheck, Banknote,
  CalendarPlus, UserPlus, Receipt, Activity,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { AnimatedStatsCard } from '@/components/charts/AnimatedStatsCard'
import { AnimatedLineChart } from '@/components/charts/AnimatedLineChart'
import { AnimatedBarChart } from '@/components/charts/AnimatedBarChart'
import { AnimatedPieChart } from '@/components/charts/AnimatedPieChart'
import {
  useAgeDistribution,
  useDashboardStats,
  useDepartmentDistribution,
  useGenderDistribution,
  usePatientGrowth,
  useRecentActivity,
  useRevenueTrends,
} from '@/hooks/use-dashboard'
import { useLanguage } from '@/hooks/use-language'
import { ROUTES } from '@/lib/constants'
import type { AuditLog } from '@/types'

function formatVND(amount: number) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(amount)
}

const ACTION_LABEL_VI: Record<string, string> = {
  create: 'Tạo mới',
  update: 'Cập nhật',
  delete: 'Xóa',
  login: 'Đăng nhập',
  logout: 'Đăng xuất',
}

const TABLE_LABEL_VI: Record<string, string> = {
  patients: 'bệnh nhân',
  doctors: 'bác sĩ',
  appointments: 'lịch hẹn',
  bills: 'hóa đơn',
  users: 'người dùng',
  medical_records: 'hồ sơ y tế',
  inventory: 'kho',
}

function describeAuditLog(log: AuditLog): string {
  const action = ACTION_LABEL_VI[log.action] ?? log.action
  const target = TABLE_LABEL_VI[log.table_name] ?? log.table_name
  return `${action} ${target} #${log.record_id}`
}

export default function DashboardPage() {
  const { t } = useLanguage()
  const { data: stats, isPending: statsPending, isError: statsError } = useDashboardStats()
  const { data: patientGrowth } = usePatientGrowth()
  const { data: revenueTrends } = useRevenueTrends()
  const { data: departmentDistribution } = useDepartmentDistribution()
  const { data: genderDistribution } = useGenderDistribution()
  const { data: ageGroupDistribution } = useAgeDistribution()
  const { data: recentActivity, isError: activityError } = useRecentActivity(4)

  const analyticsReady =
    !!patientGrowth && !!revenueTrends && !!departmentDistribution && !!genderDistribution && !!ageGroupDistribution

  if (statsPending) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-4">
          <LoadingSpinner size="lg" />
          <p className="text-gray-600 font-medium">{t('common.loading')}</p>
        </div>
      </div>
    )
  }

  if (statsError) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto">
            <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">{t('dashboard.errorLoading')}</h3>
            <p className="text-gray-600">{t('common.tryAgain')}</p>
          </div>
          <Button onClick={() => window.location.reload()}>{t('dashboard.tryAgain')}</Button>
        </div>
      </div>
    )
  }

  const statCards = [
    {
      title: t('dashboard.totalPatients'),
      value: stats?.totalPatients || 0,
      icon: <Users className="w-6 h-6" />,
      color: 'blue' as const,
    },
    {
      title: t('dashboard.activeDoctors'),
      value: stats?.totalDoctors || 0,
      icon: <Stethoscope className="w-6 h-6" />,
      color: 'green' as const,
    },
    {
      title: t('dashboard.todaysAppointments'),
      value: stats?.todayAppointments || 0,
      icon: <CalendarCheck className="w-6 h-6" />,
      color: 'purple' as const,
    },
    {
      title: t('dashboard.monthlyRevenue'),
      value: stats?.monthlyRevenue || 0,
      icon: <Banknote className="w-6 h-6" />,
      color: 'orange' as const,
      formatValue: formatVND,
    },
  ]

  const quickActions = [
    {
      icon: <CalendarPlus className="w-5 h-5" />,
      label: t('dashboard.schedule'),
      href: ROUTES.APPOINTMENTS,
      iconCls: 'bg-blue-100 text-blue-600',
      hoverCls: 'hover:border-blue-400',
    },
    {
      icon: <UserPlus className="w-5 h-5" />,
      label: t('dashboard.newPatient'),
      href: ROUTES.PATIENTS,
      iconCls: 'bg-green-100 text-green-600',
      hoverCls: 'hover:border-green-400',
    },
    {
      icon: <Receipt className="w-5 h-5" />,
      label: t('dashboard.createBill'),
      href: ROUTES.BILLING,
      iconCls: 'bg-amber-100 text-amber-600',
      hoverCls: 'hover:border-amber-400',
    },
    {
      icon: <Stethoscope className="w-5 h-5" />,
      label: t('dashboard.openConsultation'),
      href: ROUTES.CONSULTATION,
      iconCls: 'bg-indigo-100 text-indigo-600',
      hoverCls: 'hover:border-indigo-400',
    },
  ]

  return (
    <div className="space-y-8 p-6">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-4xl font-bold text-gray-900 tracking-tight">{t('dashboard.title')}</h1>
        <p className="text-lg text-gray-600">{t('dashboard.welcome')}</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((card, index) => (
          <AnimatedStatsCard
            key={card.title}
            title={card.title}
            value={card.value}
            icon={card.icon}
            color={card.color}
            formatValue={card.formatValue}
            delay={index * 100}
          />
        ))}
      </div>

      {analyticsReady && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <AnimatedLineChart
              title={t('dashboard.patientGrowth')}
              description={t('dashboard.patientGrowthDesc')}
              data={patientGrowth!}
              height={300}
            />
            <AnimatedLineChart
              title={t('dashboard.revenueTrends')}
              description={t('dashboard.revenueTrendsDesc')}
              data={revenueTrends!}
              height={300}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <AnimatedPieChart
              title={t('dashboard.departmentDistribution')}
              description={t('dashboard.departmentDistributionDesc')}
              data={departmentDistribution!.map((d) => ({ ...d, color: d.color ?? '#94a3b8' }))}
              height={250}
            />
            <AnimatedPieChart
              title={t('dashboard.genderDistribution')}
              description={t('dashboard.genderDistributionDesc')}
              data={genderDistribution!.map((d) => ({ ...d, color: d.color ?? '#94a3b8' }))}
              height={250}
            />
            <AnimatedBarChart
              title={t('dashboard.ageGroupDistribution')}
              description={t('dashboard.ageGroupDistributionDesc')}
              data={ageGroupDistribution!.map((d) => ({ ...d, color: d.color ?? '#94a3b8' }))}
              height={250}
            />
          </div>
        </>
      )}

      {/* Quick actions & Recent activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card className="animate-fade-in">
          <CardHeader>
            <CardTitle className="text-xl font-semibold text-gray-900">{t('dashboard.quickActions')}</CardTitle>
            <CardDescription className="text-gray-600">{t('dashboard.quickActionsDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              {quickActions.map((action) => (
                <Link
                  key={action.href}
                  href={action.href}
                  className={`flex items-center gap-3 p-4 bg-white rounded-xl border border-slate-200 hover:shadow transition-all ${action.hoverCls}`}
                >
                  <div className={`w-10 h-10 rounded-lg grid place-items-center shrink-0 ${action.iconCls}`}>
                    {action.icon}
                  </div>
                  <span className="font-semibold text-sm text-gray-900">{action.label}</span>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="animate-fade-in">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-xl font-semibold text-gray-900">{t('dashboard.recentActivity')}</CardTitle>
              <CardDescription className="text-gray-600">{t('dashboard.recentActivityDesc')}</CardDescription>
            </div>
            <Link href={ROUTES.AUDIT_LOGS} className="text-sm text-blue-600 hover:underline shrink-0">
              {t('dashboard.viewAll')} →
            </Link>
          </CardHeader>
          <CardContent>
            {activityError ? (
              <div className="flex items-center gap-2 text-sm text-slate-500 py-4">
                <Activity className="w-4 h-4" />
                {t('dashboard.activityForbidden')}
              </div>
            ) : !recentActivity || recentActivity.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">{t('dashboard.noActivity')}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentActivity.map((log) => (
                  <li key={log.id} className="py-3 flex items-center gap-3 text-sm">
                    <span className="font-mono text-xs text-slate-400 w-16 shrink-0">
                      {formatDistanceToNow(new Date(log.created_at), { addSuffix: true, locale: vi })}
                    </span>
                    <span className="font-medium text-slate-700 truncate flex-1">
                      {describeAuditLog(log)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
