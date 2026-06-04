'use client';

import { useQuery } from '@tanstack/react-query';
import { ownerAPI, type OwnerDashboard } from '@/lib/api';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

// OWNER-01 — placeholder landing. Real platform metrics arrive with OWNER-02+.
export default function OwnerHomePage() {
  const { data, isLoading, error } = useQuery<OwnerDashboard>({
    queryKey: ['owner', 'dashboard'],
    queryFn: () => ownerAPI.getDashboard(),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Owner — Tổng quan</h1>
        <p className="text-sm text-slate-500 mt-1">
          Khu vực vận hành nền tảng. Đăng ký phòng khám, gói cước và thanh toán sẽ bổ sung ở OWNER-02+.
        </p>
      </div>

      {isLoading ? (
        <LoadingSpinner />
      ) : error ? (
        <p className="text-sm text-red-600">Không tải được dữ liệu owner.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card label="Tổng phòng khám" value={String(data?.clinics_total ?? 0)} />
          <Card label="Owner" value={data?.owner ?? '—'} />
          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:col-span-1">
            <p className="text-xs text-slate-500">Trạng thái</p>
            <p className="text-sm text-slate-700 mt-2">{data?.message}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
    </div>
  );
}
