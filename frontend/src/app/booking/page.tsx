import { Metadata } from 'next'
import BookingWizard from '@/components/booking/BookingWizard'

export const metadata: Metadata = {
  title: 'Đặt Lịch Khám Trực Tuyến | KimThanh Clinic',
  description: 'Đặt lịch khám bệnh trực tuyến nhanh chóng, chọn chuyên khoa, bác sĩ và khung giờ linh hoạt tại KimThanh Clinic.',
}

export default function BookingPage() {
  return (
    <div className="w-full">
      <BookingWizard />
    </div>
  )
}
