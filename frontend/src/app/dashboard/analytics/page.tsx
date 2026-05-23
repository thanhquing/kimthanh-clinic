'use client';

import { useCallback, useEffect, useState } from 'react';
import { LineChartCard } from '@/components/charts/LineChartCard';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/hooks/use-language';
import { analyticsAPI, dashboardAPI } from '@/lib/api';

interface DashboardStatsResponse {
  totalPatients: number;
  totalDoctors: number;
  totalAppointments: number;
  todayAppointments: number;
  monthlyRevenue: number;
  activePatients: number;
  pendingAppointments: number;
}

interface SeriesPoint {
  label: string;
  value: number;
}

type ChartRow = {
  label: string;
  appointments: number;
  revenue: number;
} & Record<string, string | number>;

export default function AnalyticsPage() {
  const { t } = useLanguage();
  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [chartData, setChartData] = useState<ChartRow[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, growth, revenue] = await Promise.all([
        dashboardAPI.getStats() as Promise<DashboardStatsResponse>,
        analyticsAPI.getPatientGrowth() as Promise<SeriesPoint[]>,
        analyticsAPI.getRevenueTrends() as Promise<SeriesPoint[]>,
      ]);
      setStats(statsRes);
      const merged: ChartRow[] = growth.map((g, i) => ({
        label: g.label,
        appointments: g.value,
        revenue: revenue[i]?.value ?? 0,
      }));
      setChartData(merged);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  if (loading && !stats) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="loading-spinner mx-auto mb-4" />
          <p className="text-muted-foreground">{t('common.loadingAnalytics')}</p>
        </div>
      </div>
    );
  }

  const kpis = [
    { label: t('dashboard.totalPatients'), value: stats?.totalPatients ?? 0 },
    { label: t('dashboard.activeDoctors'), value: stats?.totalDoctors ?? 0 },
    { label: t('dashboard.todaysAppointments'), value: stats?.todayAppointments ?? 0 },
    { label: t('dashboard.monthlyRevenue'), value: `$${(stats?.monthlyRevenue ?? 0).toLocaleString()}` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{t('analytics.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('analytics.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">{t('analytics.export')}</Button>
          <Button variant="ghost" onClick={fetchAll}>{t('analytics.refresh')}</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="card p-5">
            <p className="text-xs text-muted-foreground mb-1">{kpi.label}</p>
            <p className="text-2xl font-semibold">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <LineChartCard
          title={t('analytics.appointments')}
          description={t('analytics.monthlyVolume')}
          data={chartData}
          series={[{ key: 'appointments', color: '#0A84FF', name: t('analytics.appointments') }]}
        />
        <LineChartCard
          title={t('analytics.revenue')}
          description={t('analytics.monthlyRevenue')}
          data={chartData}
          series={[{ key: 'revenue', color: '#34C759', name: t('analytics.revenue') }]}
        />
      </div>
    </div>
  );
}
