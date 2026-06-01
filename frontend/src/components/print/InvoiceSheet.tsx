// TASK-UI-20 — Invoice sheet (A5). Pure presentational.
// Markup mirrors `frontend/mocks/print-templates.html` lines 339–424. The
// e-invoice QR block from the mock is intentionally omitted per scope.

interface InvoiceLineItem {
  name: string
  unit_price: number
  qty: number
  amount: number
}

interface InvoiceSheetProps {
  clinic: { name: string; address: string; phone: string; tax_code?: string }
  invoice: {
    id: string
    date: string
    items: InvoiceLineItem[]
    subtotal: number
    tax: number
    discount: number
    total: number
    method?: string
    cashier?: string
    totalWords?: string
  }
  patient: { name: string; phone?: string; address?: string }
}

function fmtVND(n: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(n)) + ' ₫'
}

export default function InvoiceSheet({ clinic, invoice, patient }: InvoiceSheetProps) {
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
              {clinic.tax_code && (
                <>
                  MST: <span>{clinic.tax_code}</span> ·{' '}
                </>
              )}
              ĐT: <span>{clinic.phone}</span>
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] muted">Hoá đơn số</div>
          <div className="font-bold font-mono brand">{invoice.id}</div>
          <div className="text-[10px] muted mt-1">
            Ngày: <b>{invoice.date}</b>
          </div>
        </div>
      </header>

      <h2 className="text-center font-extrabold text-[16px] tracking-wide mt-4 brand">
        HOÁ ĐƠN TÍNH TIỀN
      </h2>
      <div className="text-center text-[10px] muted mb-3">(Khám bệnh &amp; cấp thuốc tại quầy)</div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-1">
        <div>
          <span className="muted">Khách hàng:</span> <b>{patient.name}</b>
        </div>
        <div>
          <span className="muted">SĐT:</span> <b>{patient.phone ?? '—'}</b>
        </div>
        <div className="col-span-2">
          <span className="muted">Địa chỉ:</span> <b>{patient.address ?? '—'}</b>
        </div>
      </div>

      <table className="w-full mt-3 border-collapse text-[11.5px]">
        <thead>
          <tr className="bg-gray-100 ink">
            <th className="border rule px-2 py-1.5 w-8 text-center">#</th>
            <th className="border rule px-2 py-1.5 text-left">Dịch vụ / Thuốc</th>
            <th className="border rule px-2 py-1.5 w-20 text-right">Đơn giá</th>
            <th className="border rule px-2 py-1.5 w-10 text-center">SL</th>
            <th className="border rule px-2 py-1.5 w-24 text-right">Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.length === 0 ? (
            <tr>
              <td colSpan={5} className="border rule text-center muted py-3">
                Không có hạng mục.
              </td>
            </tr>
          ) : (
            invoice.items.map((it, i) => (
              <tr key={i}>
                <td className="border rule text-center">{i + 1}</td>
                <td className="border rule px-2">{it.name}</td>
                <td className="border rule text-right pr-2">{fmtVND(it.unit_price)}</td>
                <td className="border rule text-center">{it.qty}</td>
                <td className="border rule text-right pr-2 font-semibold">
                  {fmtVND(it.amount)}
                </td>
              </tr>
            ))
          )}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={4} className="border rule text-right px-2 py-1 muted">
              Tạm tính
            </td>
            <td className="border rule text-right pr-2">{fmtVND(invoice.subtotal)}</td>
          </tr>
          <tr>
            <td colSpan={4} className="border rule text-right px-2 py-1 muted">
              VAT
            </td>
            <td className="border rule text-right pr-2">{fmtVND(invoice.tax)}</td>
          </tr>
          <tr>
            <td colSpan={4} className="border rule text-right px-2 py-1 muted">
              Giảm giá
            </td>
            <td className="border rule text-right pr-2">−{fmtVND(invoice.discount)}</td>
          </tr>
          <tr className="bg-gray-100">
            <td colSpan={4} className="border rule text-right px-2 py-2 font-bold">
              TỔNG CỘNG (VND)
            </td>
            <td className="border rule text-right pr-2 font-extrabold brand text-[14px]">
              {fmtVND(invoice.total)}
            </td>
          </tr>
        </tfoot>
      </table>

      {invoice.totalWords && (
        <div className="mt-2 text-[11px]">
          <span className="muted">Bằng chữ:</span> <i>{invoice.totalWords}</i>
        </div>
      )}
      <div className="mt-1 text-[11px]">
        <span className="muted">Hình thức thanh toán:</span> <b>{invoice.method ?? '—'}</b>
        {' · '}
        <span className="muted">Thu ngân:</span> <b>{invoice.cashier ?? '—'}</b>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 text-center text-[11px]">
        <div>
          <div className="muted italic">Khách hàng</div>
          <div className="h-12" />
          <div className="border-t rule pt-1 font-semibold">Ký, ghi rõ họ tên</div>
        </div>
        <div>
          <div className="muted italic">Thu ngân</div>
          <div className="h-12" />
          <div className="border-t rule pt-1 font-semibold">{invoice.cashier ?? '—'}</div>
        </div>
      </div>

      <div className="mt-4 text-center text-[10px] muted italic">
        Cảm ơn quý khách. Chúc quý khách mau bình phục!
      </div>

      <div className="print-footer mt-4">
        <div className="pf-brand">KIMTHANHSOFT.COM</div>
        <div className="pf-line">Phần mềm quản lý phòng khám</div>
      </div>
    </section>
  )
}
