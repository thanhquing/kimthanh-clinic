import Link from 'next/link'
import Image from 'next/image'
import { Phone, MapPin, Clock } from 'lucide-react'

export default function BookingLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'rgb(var(--muted))' }}>
      {/* Header */}
      <header
        className="sticky top-0 z-50 safe-area-inset"
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          borderBottom: '1px solid rgb(var(--border))',
        }}
      >
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2" id="booking-home-link">
            <Image
              src="/kimthanh-logo.png"
              alt="KimThanh Clinic"
              width={36}
              height={36}
              className="rounded-lg"
            />
            <span className="font-semibold text-base" style={{ color: 'rgb(var(--foreground))' }}>
              KimThanh
            </span>
          </Link>
          <span
            className="text-sm font-medium px-3 py-1.5 rounded-full"
            style={{
              backgroundColor: 'rgb(var(--primary) / 0.1)',
              color: 'rgb(var(--primary))',
            }}
          >
            Đặt lịch khám
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-lg mx-auto px-4 py-6">
        {children}
      </main>

      {/* Footer */}
      <footer
        className="safe-area-inset"
        style={{
          backgroundColor: 'rgb(var(--card))',
          borderTop: '1px solid rgb(var(--border))',
        }}
      >
        <div className="max-w-lg mx-auto px-4 py-6 space-y-3">
          <div className="flex items-center gap-2 text-sm" style={{ color: 'rgb(var(--foreground))' }}>
            <Phone size={14} style={{ color: 'rgb(var(--primary))' }} />
            <span className="font-medium">Hotline:</span>
            <a href="tel:0123456789" className="font-semibold" style={{ color: 'rgb(var(--primary))' }}>
              0123 456 789
            </a>
          </div>
          <div className="flex items-start gap-2 text-sm" style={{ color: 'rgb(var(--muted-foreground))' }}>
            <MapPin size={14} className="mt-0.5 shrink-0" />
            <span>123 Đường Nguyễn Văn Linh, Quận 7, TP. Hồ Chí Minh</span>
          </div>
          <div className="flex items-center gap-2 text-sm" style={{ color: 'rgb(var(--muted-foreground))' }}>
            <Clock size={14} />
            <span>Thứ 2 - Thứ 7: 07:00 - 17:00</span>
          </div>
          <p className="text-xs pt-2" style={{ color: 'rgb(var(--muted-foreground))', borderTop: '1px solid rgb(var(--border))' }}>
            © 2026 KimThanh Clinic. Đã đăng ký bản quyền.
          </p>
        </div>
      </footer>
    </div>
  )
}
