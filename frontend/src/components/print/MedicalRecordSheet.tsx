// TASK-UI-20 — Medical Record sheet (A5). Pure presentational.
// Markup mirrors `frontend/mocks/print-templates.html` lines 158–241.

interface MedicalRecordSheetProps {
  clinic: { name: string; address: string; phone: string; email?: string }
  record: {
    id: string
    date: string
    chiefComplaint?: string
    history?: string
    examination?: string
    diagnosis: string
    treatmentPlan?: string
    notes?: string
  }
  patient: {
    name: string
    age?: number | null
    gender?: string
    phone?: string
    address?: string
  }
  doctor: { name: string }
  vitals?: { pulse?: string; bp?: string; temp?: string; spo2?: string }
}

export default function MedicalRecordSheet({
  clinic,
  record,
  patient,
  doctor,
  vitals,
}: MedicalRecordSheetProps) {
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
              {clinic.email && (
                <>
                  {' · '}Email: <span>{clinic.email}</span>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] muted">Mã hồ sơ</div>
          <div className="font-bold font-mono">{record.id}</div>
        </div>
      </header>

      <h2 className="text-center font-extrabold text-[15px] tracking-wide mt-4 mb-1 brand">
        PHIẾU KHÁM BỆNH
      </h2>
      <div className="text-center text-[10px] muted mb-3">(Outpatient Medical Record)</div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
        <div>
          <span className="muted">Họ tên:</span> <b>{patient.name}</b>
        </div>
        <div>
          <span className="muted">Giới tính:</span> <b>{patient.gender ?? '—'}</b>
        </div>
        <div>
          <span className="muted">Tuổi:</span> <b>{patient.age ?? '—'}</b>
        </div>
        <div>
          <span className="muted">Điện thoại:</span> <b>{patient.phone ?? '—'}</b>
        </div>
        <div className="col-span-2">
          <span className="muted">Địa chỉ:</span> <b>{patient.address ?? '—'}</b>
        </div>
        <div>
          <span className="muted">Ngày khám:</span> <b>{record.date}</b>
        </div>
        <div>
          <span className="muted">Bác sĩ:</span> <b>{doctor.name}</b>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <div>
          <div className="font-bold brand">1. Lý do khám (Chief complaint)</div>
          <div className="field-line">{record.chiefComplaint || ' '}</div>
        </div>
        <div>
          <div className="font-bold brand">2. Tiền sử bệnh (History)</div>
          <div className="field-line">{record.history || ' '}</div>
        </div>
        <div>
          <div className="font-bold brand">3. Khám lâm sàng (Examination)</div>
          <div className="grid grid-cols-4 gap-2 text-[11px] my-1">
            <div className="bg-gray-100 rounded px-2 py-1">
              <span className="muted">Mạch:</span> <b>{vitals?.pulse ?? '—'}</b>
            </div>
            <div className="bg-gray-100 rounded px-2 py-1">
              <span className="muted">HA:</span> <b>{vitals?.bp ?? '—'}</b>
            </div>
            <div className="bg-gray-100 rounded px-2 py-1">
              <span className="muted">Nhiệt độ:</span> <b>{vitals?.temp ?? '—'}</b>
            </div>
            <div className="bg-gray-100 rounded px-2 py-1">
              <span className="muted">SpO₂:</span> <b>{vitals?.spo2 ?? '—'}</b>
            </div>
          </div>
          <div className="field-line">{record.examination || ' '}</div>
        </div>
        <div>
          <div className="font-bold brand">4. Chẩn đoán (Diagnosis)</div>
          <div className="field-line">{record.diagnosis}</div>
        </div>
        <div>
          <div className="font-bold brand">5. Hướng điều trị / Ghi chú</div>
          <div className="field-line">{record.treatmentPlan || ' '}</div>
          <div className="field-line">{record.notes || ' '}</div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 text-center">
        <div>
          <div className="text-[10px] muted italic">Người bệnh / người nhà</div>
          <div className="h-16" />
          <div className="border-t rule pt-1 font-semibold">Ký, ghi rõ họ tên</div>
        </div>
        <div>
          <div className="text-[10px] muted italic">
            Ngày <b>{record.date}</b>
          </div>
          <div className="font-bold">Bác sĩ khám bệnh</div>
          <div className="h-12 grid place-items-center">
            <div className="w-20 h-20 rounded-full border-2 border-dashed border-gray-400 grid place-items-center text-[9px] text-gray-500 italic">
              Chữ ký / Mộc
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
