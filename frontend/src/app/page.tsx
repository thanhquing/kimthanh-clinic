import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { LandingHeader } from '@/components/landing/LandingHeader'
import { ContactForm } from '@/components/landing/ContactForm'

export const metadata: Metadata = {
  title: 'KimThanh — Quản lý phòng khám đơn giản',
  description:
    'KimThanh Clinic — SaaS quản lý phòng khám 1–5 bác sĩ: đặt lịch online, TV gọi số, EHR, hóa đơn VietQR. Dùng thử 14 ngày miễn phí.',
  openGraph: {
    title: 'KimThanh — Quản lý phòng khám đơn giản hơn Excel',
    description: 'Đặt lịch, xếp hàng, EHR và hóa đơn VietQR — tất cả trong một nền tảng tiếng Việt.',
    images: [{ url: '/landing/og-cover.jpg', width: 1200, height: 630 }],
    locale: 'vi_VN',
    type: 'website',
  },
  twitter: { card: 'summary_large_image' },
}

const STATS = [
  { value: '1.2k+', label: 'Phòng khám tin dùng' },
  { value: '320k', label: 'Lịch hẹn xử lý/tháng' },
  { value: '99.9%', label: 'Uptime SLA' },
  { value: '4.9★', label: 'Đánh giá khách hàng' },
] as const

const FEATURES = [
  { icon: '📅', color: 'blue', title: 'Đặt lịch online', desc: 'Bệnh nhân đặt qua mobile, tự động xếp hàng. Ưu tiên khi thanh toán trước.' },
  { icon: '📺', color: 'amber', title: 'TV gọi số tự động', desc: 'Màn hình hàng đợi realtime qua WebSocket, gọi tên to rõ.' },
  { icon: '🩺', color: 'green', title: 'Phòng khám điện tử', desc: 'Bác sĩ xem triệu chứng, tiền sử, kê đơn structured ngay trong giờ khám.' },
  { icon: '👥', color: 'purple', title: 'Hồ sơ bệnh nhân 360°', desc: 'Timeline, dị ứng, tài liệu, BHYT — tất cả ở một nơi.' },
  { icon: '🧾', color: 'red', title: 'Hóa đơn VND + VietQR', desc: 'Tạo bill nhiều dòng, thu tiền cash/QR, in giấy A4/A5.' },
  { icon: '📊', color: 'slate', title: 'Thống kê doanh thu', desc: 'KPI ngày/tuần/tháng, top bác sĩ, cohort quay lại.' },
] as const

const SPOTLIGHTS = [
  {
    img: '/landing/feature-booking.jpg',
    title: 'Phòng khám của bạn mở cửa 24/7',
    desc: 'Bệnh nhân tự đặt lịch qua mobile trong 30 giây. Tự động chia khe giờ, gửi SMS xác nhận, ưu tiên khách thanh toán trước — bạn không cần trực điện thoại ngoài giờ.',
    link: '#contact',
    cta: 'Liên hệ xem demo',
    reverse: false,
  },
  {
    img: '/landing/feature-ehr.jpg',
    title: 'EHR & kê đơn ngay trong giờ khám',
    desc: 'Bác sĩ xem tiền sử, dị ứng, kết quả XN cũ. Kê đơn structured có gợi ý tương tác thuốc.',
    link: '/dashboard/consultation',
    cta: 'Xem phòng khám',
    reverse: true,
  },
  {
    img: '/landing/feature-payment.jpg',
    title: 'Thanh toán VietQR — nhận tiền tức thì',
    desc: 'Tạo hóa đơn nhiều dòng, quét QR thanh toán liên ngân hàng, đối soát tự động.',
    link: '/dashboard/billing',
    cta: 'Xem hóa đơn',
    reverse: false,
  },
] as const

const CUSTOMER_CLINICS = [
  {
    img: '/landing/doctor-1.jpg',
    name: 'PK Đa Khoa Tâm An',
    location: 'Quận 7, TP.HCM',
    meta: '3 bác sĩ · ~600 lượt khám/tháng',
  },
  {
    img: '/landing/doctor-2.jpg',
    name: 'PK Sản Phụ Khoa An Bình',
    location: 'Bình Thạnh, TP.HCM',
    meta: '2 bác sĩ · ~450 lượt khám/tháng',
  },
  {
    img: '/landing/doctor-3.jpg',
    name: 'PK Nhi Hoa Mai',
    location: 'Thủ Đức, TP.HCM',
    meta: '4 bác sĩ · ~900 lượt khám/tháng',
  },
] as const

const TESTIMONIALS = [
  {
    img: '/landing/patient-1.jpg',
    name: 'BS. Nguyễn Văn An',
    role: 'Chủ PK Đa Khoa Tâm An',
    quote: '"Sau 3 tháng dùng KimThanh, doanh thu phòng khám tăng 18% nhờ giảm no-show và quản lý hoá đơn chặt hơn. Lễ tân tiết kiệm gần 2 giờ mỗi ngày."',
  },
  {
    img: '/landing/patient-2.jpg',
    name: 'Chị Hồng Lan',
    role: 'Lễ tân PK Nhi Hoa Mai',
    quote: '"Trước phải dùng 3 cuốn sổ, giờ chỉ cần 1 màn hình. Bệnh nhân quét QR là xong check-in, không còn cảnh chen lấn lấy số."',
  },
] as const

const STEPS = [
  { icon: '📱', label: 'Đặt lịch', role: 'BN', color: 'blue' },
  { icon: '✅', label: 'Check-in', role: 'LT', color: 'amber' },
  { icon: '📺', label: 'Chờ gọi tên', role: 'HT', color: 'purple' },
  { icon: '🩺', label: 'Khám bệnh', role: 'BS', color: 'green' },
  { icon: '💊', label: 'Kê đơn', role: 'BS', color: 'green' },
  { icon: '🧾', label: 'Thanh toán', role: 'LT', color: 'amber' },
  { icon: '💊', label: 'Nhận thuốc', role: 'LT', color: 'amber' },
] as const

const PREVIEW_BARS = [40, 55, 30, 70, 85, 60, 90]

const FAQS = [
  { q: 'Phòng khám có cần cài đặt phần mềm không?', a: 'Không. KimThanh chạy trên trình duyệt Chrome/Safari, tablet hoặc TV. Mở là dùng được ngay, không cần IT setup.' },
  { q: 'Dữ liệu phòng khám của tôi có an toàn?', a: 'Mã hoá TLS toàn bộ kết nối, sao lưu hàng ngày, audit log mọi thao tác sửa-xoá. Dữ liệu lưu tại datacenter ở Việt Nam.' },
  { q: 'Tôi đang dùng Excel/Word — có thể chuyển dữ liệu sang KimThanh không?', a: 'Có. Đội hỗ trợ sẽ import dữ liệu bệnh nhân, lịch hẹn, hoá đơn từ Excel của bạn trong vòng 1–2 ngày làm việc, hoàn toàn miễn phí khi đăng ký Pro trở lên.' },
  { q: 'Có hỗ trợ in hoá đơn VAT không?', a: 'Có template A4/A5 chuẩn VN, xuất PDF, sắp tới tích hợp hoá đơn điện tử theo Nghị định 123.' },
  { q: 'Nếu phòng khám muốn ngừng sử dụng, dữ liệu thế nào?', a: 'Xuất toàn bộ dữ liệu (BN, lịch hẹn, hoá đơn, hồ sơ y tế) sang file Excel/JSON bất cứ lúc nào. Không khoá dữ liệu, không tính phí huỷ.' },
]

const FEATURE_ICON_BG: Record<string, string> = {
  blue: 'bg-blue-100 text-blue-600',
  amber: 'bg-amber-100 text-amber-600',
  green: 'bg-green-100 text-green-600',
  purple: 'bg-purple-100 text-purple-600',
  red: 'bg-red-100 text-red-600',
  slate: 'bg-slate-100 text-slate-600',
}

const STEP_ROLE_BG: Record<string, string> = {
  blue: 'bg-blue-100 text-blue-700',
  amber: 'bg-amber-100 text-amber-700',
  green: 'bg-green-100 text-green-700',
  purple: 'bg-purple-100 text-purple-700',
}

export default function LandingPage() {
  return (
    <div className="bg-white text-slate-800">
      <LandingHeader />

      {/* HERO */}
      <section className="py-16 md:py-24 px-6 overflow-hidden">
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-12 items-center">
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold mb-5">
              ★ Made in Vietnam · SaaS cho phòng khám 1–5 bác sĩ
            </span>
            <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.05]">
              Quản lý phòng khám
              <br />
              <span className="text-blue-600">đơn giản hơn Excel</span>
            </h1>
            <p className="mt-6 text-lg text-slate-600 max-w-lg">
              Đặt lịch online, xếp hàng tự động, gọi tên qua TV, hồ sơ y tế, hóa đơn VND — tất cả trong một nền tảng.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#contact"
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3.5 rounded-xl font-semibold shadow-lg shadow-blue-600/20"
              >
                📅 Đặt lịch demo
              </a>
              <Link
                href="/dashboard"
                className="bg-white border border-slate-300 hover:border-slate-400 text-slate-800 px-6 py-3.5 rounded-xl font-semibold"
              >
                Xem dashboard demo →
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-6 text-sm text-slate-500">
              <div>✓ Không cần cài đặt</div>
              <div>✓ Dùng thử 14 ngày</div>
              <div>✓ Hỗ trợ tiếng Việt</div>
            </div>
          </div>
          <div className="relative">
            <div className="absolute -inset-6 bg-gradient-to-br from-blue-100 via-blue-50 to-transparent rounded-[2rem] -z-10" />
            <Image
              src="/landing/hero.jpg"
              alt="Lễ tân KimThanh Clinic sử dụng tablet"
              width={1920}
              height={1080}
              priority
              className="w-full h-[440px] object-cover rounded-3xl shadow-2xl shadow-blue-900/10 ring-1 ring-slate-200"
            />
            <div className="absolute -bottom-6 -left-6 bg-white rounded-2xl shadow-xl p-4 flex items-center gap-3 ring-1 ring-slate-100">
              <div className="w-10 h-10 rounded-full bg-green-100 text-green-600 grid place-items-center text-lg">✓</div>
              <div>
                <div className="text-sm font-bold">+1.248 phòng khám</div>
                <div className="text-xs text-slate-500">đã tin dùng KimThanh</div>
              </div>
            </div>
            <div className="absolute -top-4 -right-4 bg-white rounded-2xl shadow-xl px-4 py-3 ring-1 ring-slate-100">
              <div className="text-xs text-slate-500">Doanh thu PK mẫu hôm nay</div>
              <div className="text-2xl font-extrabold text-blue-600">68 tr ₫</div>
            </div>
          </div>
        </div>
      </section>

      {/* STATS BAR */}
      <section className="py-10 px-6 border-y border-slate-100 bg-slate-50/50">
        <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {STATS.map((s) => (
            <div key={s.label}>
              <div className="text-3xl font-extrabold text-slate-900">{s.value}</div>
              <div className="text-xs text-slate-500 mt-1">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="py-16 px-6 bg-slate-50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-2">Đầy đủ cho phòng khám của bạn</h2>
          <p className="text-center text-slate-500 mb-12">6 nhóm tính năng cốt lõi, sẵn sàng dùng ngay</p>
          <div className="grid md:grid-cols-3 gap-5">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-white p-6 rounded-2xl border border-slate-200">
                <div className={`w-11 h-11 rounded-xl ${FEATURE_ICON_BG[f.color]} grid place-items-center text-xl`}>
                  {f.icon}
                </div>
                <h3 className="mt-4 font-bold">{f.title}</h3>
                <p className="text-sm text-slate-600 mt-2">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DASHBOARD PREVIEW */}
      <section className="py-16 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="rounded-3xl bg-slate-900 text-white p-10 grid md:grid-cols-2 gap-8 items-center">
            <div>
              <h3 className="text-3xl font-bold">Xem bảng điều khiển trực tiếp</h3>
              <p className="text-slate-300 mt-3">Giao diện sạch, tốc độ cao, mobile-first cho lễ tân và bác sĩ.</p>
              <Link
                href="/dashboard"
                className="inline-block mt-5 bg-blue-600 hover:bg-blue-700 px-5 py-3 rounded-xl font-semibold"
              >
                Xem Dashboard demo →
              </Link>
            </div>
            <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-900 p-4 rounded-xl">
                  <div className="text-xs text-slate-400">Bệnh nhân</div>
                  <div className="text-2xl font-bold mt-1">1.248</div>
                  <div className="text-xs text-green-400 mt-1">↗ 12%</div>
                </div>
                <div className="bg-slate-900 p-4 rounded-xl">
                  <div className="text-xs text-slate-400">Doanh thu tháng</div>
                  <div className="text-2xl font-bold mt-1">68 tr ₫</div>
                  <div className="text-xs text-green-400 mt-1">↗ 8%</div>
                </div>
                <div className="bg-slate-900 p-4 rounded-xl col-span-2">
                  <div className="text-xs text-slate-400 mb-2">Lịch hẹn 7 ngày</div>
                  <div className="flex items-end gap-1 h-16">
                    {PREVIEW_BARS.map((h, i) => (
                      <div key={i} className="flex-1 bg-blue-500/60 rounded-t" style={{ height: `${h}%` }} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURE SPOTLIGHTS */}
      <section className="py-20 px-6">
        <div className="max-w-6xl mx-auto space-y-20">
          {SPOTLIGHTS.map((s) => (
            <div key={s.title} className="grid md:grid-cols-2 gap-10 items-center">
              <div className={s.reverse ? 'md:order-2' : ''}>
                <Image
                  src={s.img}
                  alt={s.title}
                  width={1200}
                  height={720}
                  loading="lazy"
                  className="w-full h-[360px] object-cover rounded-3xl shadow-xl ring-1 ring-slate-200"
                />
              </div>
              <div className={s.reverse ? 'md:order-1' : ''}>
                <h3 className="text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900">{s.title}</h3>
                <p className="mt-4 text-slate-600 text-lg">{s.desc}</p>
                <a
                  href={s.link}
                  className="inline-flex items-center gap-2 mt-6 text-blue-600 hover:text-blue-700 font-semibold"
                >
                  {s.cta} →
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CUSTOMER CLINICS */}
      <section className="py-20 px-6 bg-slate-50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold">Phòng khám đã tin dùng KimThanh</h2>
            <p className="text-slate-500 mt-2">Hơn 1.200 phòng khám 1–5 bác sĩ trên cả nước đang vận hành cùng KimThanh</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {CUSTOMER_CLINICS.map((c) => (
              <div
                key={c.name}
                className="bg-white rounded-3xl overflow-hidden border border-slate-200 hover:shadow-xl hover:-translate-y-1 transition"
              >
                <Image
                  src={c.img}
                  alt={c.name}
                  width={600}
                  height={400}
                  loading="lazy"
                  className="w-full h-64 object-cover"
                />
                <div className="p-5">
                  <div className="font-bold text-lg">{c.name}</div>
                  <div className="text-blue-600 text-sm font-semibold mt-0.5">{c.location}</div>
                  <div className="text-xs text-slate-500 mt-2">{c.meta}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="py-20 px-6 bg-slate-900 text-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <Image
            src="/landing/testimonial-bg.jpg"
            alt=""
            fill
            sizes="100vw"
            className="object-cover"
          />
        </div>
        <div className="max-w-5xl mx-auto relative">
          <h2 className="text-3xl md:text-4xl font-bold text-center">Khách hàng nói gì về chúng tôi</h2>
          <div className="grid md:grid-cols-2 gap-6 mt-12">
            {TESTIMONIALS.map((t) => (
              <div key={t.name} className="bg-white/5 backdrop-blur rounded-2xl p-6 border border-white/10">
                <p className="text-lg italic text-slate-100">{t.quote}</p>
                <div className="mt-5 flex items-center gap-3">
                  <Image
                    src={t.img}
                    alt={t.name}
                    width={48}
                    height={48}
                    loading="lazy"
                    className="w-12 h-12 rounded-full object-cover"
                  />
                  <div>
                    <div className="font-semibold">{t.name}</div>
                    <div className="text-xs text-slate-400">{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WORKFLOW */}
      <section id="workflow" className="py-20 px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <span className="inline-block px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold mb-3">
              Quy trình vận hành
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900">Từ đặt lịch đến nhận thuốc — chỉ 7 bước</h2>
            <p className="mt-3 text-slate-500 max-w-2xl mx-auto">
              Trực quan cho bệnh nhân, chuẩn hoá cho phòng khám. Trung bình 25–40 phút mỗi lượt khám.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
            {STEPS.map((s, i) => (
              <div
                key={s.label}
                className="relative bg-slate-50 hover:bg-white hover:shadow-md transition rounded-2xl p-5 border border-slate-200"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="w-8 h-8 rounded-full bg-blue-600 text-white grid place-items-center text-sm font-bold">
                    {i + 1}
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${STEP_ROLE_BG[s.color]}`}>
                    {s.role}
                  </span>
                </div>
                <div className="text-2xl mb-1">{s.icon}</div>
                <div className="font-semibold text-sm text-slate-900">{s.label}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 justify-center text-[11px] text-slate-500">
            <span><b className="text-blue-700">BN</b> Bệnh nhân</span>·
            <span><b className="text-amber-700">LT</b> Lễ tân</span>·
            <span><b className="text-green-700">BS</b> Bác sĩ</span>·
            <span><b className="text-purple-700">HT</b> Hệ thống tự động</span>
          </div>

          <div className="grid md:grid-cols-4 gap-5 mt-14">
            <div className="md:col-span-3 grid md:grid-cols-3 gap-5">
              <div className="rounded-2xl p-5 bg-gradient-to-br from-blue-50 to-white border border-blue-100">
                <div className="text-2xl mb-2">📱</div>
                <div className="font-bold text-slate-900">Qua App / Web</div>
                <p className="text-xs text-slate-600 mt-1">BN tự đặt 24/7, nhận QR + SMS xác nhận.</p>
              </div>
              <div className="rounded-2xl p-5 bg-gradient-to-br from-amber-50 to-white border border-amber-100">
                <div className="text-2xl mb-2">📞</div>
                <div className="font-bold text-slate-900">Gọi điện thoại</div>
                <p className="text-xs text-slate-600 mt-1">Lễ tân đặt hộ, phù hợp BN lớn tuổi.</p>
              </div>
              <div className="rounded-2xl p-5 bg-gradient-to-br from-green-50 to-white border border-green-100">
                <div className="text-2xl mb-2">🚶</div>
                <div className="font-bold text-slate-900">Đến trực tiếp</div>
                <p className="text-xs text-slate-600 mt-1">Walk-in: gộp đặt lịch + check-in một bước.</p>
              </div>
            </div>
            <div className="rounded-2xl p-5 bg-gradient-to-br from-teal-600 to-green-700 text-white">
              <div className="text-2xl mb-2">🔁</div>
              <div className="font-bold">Tái khám tự động</div>
              <p className="text-xs opacity-90 mt-1">Hệ thống nhắc trước 2 ngày qua SMS/Zalo. BN bấm 1 nút để xác nhận.</p>
            </div>
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="py-16 px-6 bg-slate-50">
        <div className="max-w-5xl mx-auto text-center">
          <h2 className="text-3xl font-bold">Bảng giá đơn giản</h2>
          <p className="text-slate-500 mt-2">Không phí ẩn. Hủy bất kỳ lúc nào.</p>
          <div className="grid md:grid-cols-3 gap-5 mt-10 text-left">
            <div className="bg-white p-7 rounded-2xl border border-slate-200">
              <div className="text-sm font-semibold text-slate-500">Starter</div>
              <div className="mt-2 text-4xl font-bold">
                490k<span className="text-base text-slate-500 font-normal"> ₫/tháng</span>
              </div>
              <ul className="mt-5 space-y-2 text-sm text-slate-600">
                <li>✓ 1 bác sĩ</li>
                <li>✓ 200 lịch/tháng</li>
                <li>✓ TV display</li>
              </ul>
            </div>
            <div className="bg-blue-600 text-white p-7 rounded-2xl ring-4 ring-blue-200 relative">
              <span className="absolute -top-3 left-7 bg-amber-400 text-amber-900 px-2 py-0.5 rounded text-xs font-bold">
                PHỔ BIẾN
              </span>
              <div className="text-sm font-semibold opacity-80">Pro</div>
              <div className="mt-2 text-4xl font-bold">
                990k<span className="text-base font-normal opacity-80"> ₫/tháng</span>
              </div>
              <ul className="mt-5 space-y-2 text-sm opacity-95">
                <li>✓ 3 bác sĩ</li>
                <li>✓ Không giới hạn lịch</li>
                <li>✓ VietQR + SMS reminder</li>
              </ul>
            </div>
            <div className="bg-white p-7 rounded-2xl border border-slate-200">
              <div className="text-sm font-semibold text-slate-500">Clinic+</div>
              <div className="mt-2 text-4xl font-bold">
                1.9tr<span className="text-base text-slate-500 font-normal"> ₫/tháng</span>
              </div>
              <ul className="mt-5 space-y-2 text-sm text-slate-600">
                <li>✓ 5+ bác sĩ</li>
                <li>✓ Multi-room</li>
                <li>✓ API + Audit log</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* CONTACT */}
      <section id="contact" className="py-20 px-6 bg-white">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-10">
            <span className="inline-block px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold mb-3">
              Liên hệ
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900">Để chúng tôi tư vấn cho phòng khám của bạn</h2>
            <p className="mt-3 text-slate-500">
              Demo trực tiếp, setup mẫu trong 15 phút. Không cần thẻ tín dụng.
            </p>
          </div>
          <ContactForm />
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-16 px-6 bg-slate-50">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-8">Câu hỏi thường gặp</h2>
          <div className="space-y-3">
            {FAQS.map((f) => (
              <details key={f.q} className="bg-white border border-slate-200 rounded-xl p-5">
                <summary className="font-semibold cursor-pointer">{f.q}</summary>
                <p className="mt-3 text-slate-600">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-200 py-10 px-6 text-sm text-slate-500">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between gap-4">
          <div>© {new Date().getFullYear()} KimThanh Clinic. Made with ♥ in Vietnam.</div>
          <div className="flex gap-5">
            <Link href="#">Điều khoản</Link>
            <Link href="#">Bảo mật</Link>
            <Link href="#contact">Liên hệ</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
