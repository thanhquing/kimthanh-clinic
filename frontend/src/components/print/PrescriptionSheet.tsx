// TASK-UI-20 — Prescription sheet (A5). Pure presentational.
// Markup mirrors `frontend/mocks/print-templates.html` lines 247–333.

interface PrescriptionLineItem {
  name: string
  strength?: string
  qty: number | string
  instructions: string
}

interface PrescriptionSheetProps {
  clinic: { name: string; address: string; phone: string }
  rx: {
    id: string
    date: string
    items: PrescriptionLineItem[]
    note?: string
  }
  patient: { name: string; age?: number | null; gender?: string }
  diagnosis: string
  doctor: { name: string }
}

const MIN_ROWS = 5

export default function PrescriptionSheet({
  clinic,
  rx,
  patient,
  diagnosis,
  doctor,
}: PrescriptionSheetProps) {
  // Pad up to 5 rows for visual consistency with the printed mock; render all
  // items if there are more than 5.
  const padCount = Math.max(0, MIN_ROWS - rx.items.length)
  const padding: PrescriptionLineItem[] = Array.from({ length: padCount }, () => ({
    name: '',
    qty: '',
    instructions: '',
  }))
  const rows = [...rx.items, ...padding]

  return (
    <section className="print-sheet font-sans text-[12px] ink w-[148mm] mx-auto p-[12mm]">
      <header className="flex items-start justify-between border-b-2 rule pb-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-lg bg-brand grid place-items-center text-white font-extrabold text-xl">
            K
          </div>
          <div>
            <div className="font-extrabold text-base">{clinic.name}</div>
            <div className="text-[10px] muted">{clinic.address}</div>
            <div className="text-[10px] muted">
              ĐT: <span>{clinic.phone}</span>
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] muted">Số đơn</div>
          <div className="font-bold font-mono">{rx.id}</div>
        </div>
      </header>

      <div className="flex items-center justify-center gap-3 mt-4 mb-2">
        <span className="font-serif text-4xl brand font-extrabold italic">℞</span>
        <h2 className="text-center font-extrabold text-[16px] tracking-wide brand">
          ĐƠN THUỐC
        </h2>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
        <div>
          <span className="muted">Họ tên:</span> <b>{patient.name}</b>
        </div>
        <div>
          <span className="muted">Tuổi / Giới:</span>{' '}
          <b>
            <span>{patient.age ?? '—'}</span> · <span>{patient.gender ?? '—'}</span>
          </b>
        </div>
        <div className="col-span-2">
          <span className="muted">Chẩn đoán:</span> <b>{diagnosis}</b>
        </div>
        <div>
          <span className="muted">Ngày kê:</span> <b>{rx.date}</b>
        </div>
        <div>
          <span className="muted">Bác sĩ:</span> <b>{doctor.name}</b>
        </div>
      </div>

      <table className="w-full mt-4 border-collapse text-[11.5px]">
        <thead>
          <tr className="bg-gray-100 ink">
            <th className="border rule px-2 py-1.5 w-8 text-center">#</th>
            <th className="border rule px-2 py-1.5 text-left">Tên thuốc</th>
            <th className="border rule px-2 py-1.5 w-20 text-center">Hàm lượng</th>
            <th className="border rule px-2 py-1.5 w-14 text-center">SL</th>
            <th className="border rule px-2 py-1.5 text-left">Cách dùng</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((it, i) => {
            const empty = !it.name
            return (
              <tr key={i}>
                <td
                  className={`border rule text-center py-1.5 ${empty ? 'text-gray-300' : ''}`}
                >
                  {i + 1}
                </td>
                <td className="border rule px-2">{it.name || ' '}</td>
                <td className="border rule text-center">{it.strength ?? ''}</td>
                <td className="border rule text-center">{it.qty}</td>
                <td className="border rule px-2">{it.instructions}</td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {rx.note && (
        <div className="mt-3 p-2 bg-gray-100 border-l-4 border-gray-400 text-[11px]">
          <b>Lưu ý:</b> {rx.note}
        </div>
      )}

      <div className="mt-4 flex justify-between items-end">
        <div className="text-[10px] muted italic">
          Đơn có giá trị trong vòng <b>5 ngày</b> kể từ ngày kê.
        </div>
        <div className="text-center">
          <div className="text-[10px] muted italic">
            Ngày <b>{rx.date}</b>
          </div>
          <div className="font-bold">Bác sĩ kê đơn</div>
          <div className="h-12 grid place-items-center">
            <div className="w-16 h-16 rounded-full border-2 border-dashed border-gray-400 grid place-items-center text-[9px] text-gray-500 italic">
              Ký &amp; đóng dấu
            </div>
          </div>
          <div className="font-bold">{doctor.name}</div>
        </div>
      </div>

      <div className="print-footer mt-4">
        <div className="pf-brand">KIMTHANHSOFT.COM</div>
        <div className="pf-line">Phần mềm quản lý phòng khám</div>
      </div>
    </section>
  )
}
