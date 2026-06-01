// TASK-UI-20 — Queue Ticket (80mm thermal). Pure presentational; caller
// composes props from existing queries (no new endpoints).
// Markup mirrors `frontend/mocks/print-templates.html` lines 115–152.

interface QueueTicketProps {
  clinic: { name: string; address: string; hotline: string }
  ticket: {
    number: string
    counter?: string
    date: string
    time: string
    waitingAhead?: number
    etaMinutes?: number
  }
  patient: { name: string }
}

export default function QueueTicket({ clinic, ticket, patient }: QueueTicketProps) {
  return (
    <section className="print-sheet font-sans w-[80mm] mx-auto p-[6mm_5mm]">
      <div className="text-center">
        <div className="mx-auto w-12 h-12 rounded-full bg-brand grid place-items-center text-white font-extrabold text-xl">
          K
        </div>
        <div className="mt-2 font-extrabold text-base ink">{clinic.name}</div>
        <div className="text-[10px] muted">{clinic.address}</div>
        <div className="text-[10px] muted">{clinic.hotline}</div>
      </div>

      <div className="perf-top mt-3 pt-3 text-center">
        <div className="text-xs muted uppercase tracking-widest">Số thứ tự</div>
        <div className="text-[72px] leading-none font-extrabold brand my-1 font-mono">
          {ticket.number}
        </div>
        {ticket.counter && (
          <div className="text-xs ink font-semibold">
            Quầy khám: <span>{ticket.counter}</span>
          </div>
        )}
      </div>

      <div className="mt-3 pt-3 border-t border-dashed rule text-[12px] space-y-1">
        <div className="flex justify-between">
          <span className="muted">Ngày:</span>
          <span className="font-semibold">{ticket.date}</span>
        </div>
        <div className="flex justify-between">
          <span className="muted">Giờ in:</span>
          <span className="font-semibold font-mono">{ticket.time}</span>
        </div>
        <div className="flex justify-between">
          <span className="muted">Bệnh nhân:</span>
          <span className="font-semibold">{patient.name}</span>
        </div>
        {typeof ticket.waitingAhead === 'number' && (
          <div className="flex justify-between">
            <span className="muted">Trước bạn:</span>
            <span className="font-semibold">{ticket.waitingAhead} người</span>
          </div>
        )}
        {typeof ticket.etaMinutes === 'number' && (
          <div className="flex justify-between">
            <span className="muted">Dự kiến:</span>
            <span className="font-semibold">~ {ticket.etaMinutes} phút</span>
          </div>
        )}
      </div>

      <div className="mt-3 text-center text-[11px] ink font-semibold">
        Vui lòng giữ phiếu &amp; chờ gọi tên
      </div>
      <div className="text-center text-[10px] muted mt-1">Cảm ơn quý khách</div>

      <div className="print-footer mt-3">
        <div className="pf-brand">KIMTHANHSOFT.COM</div>
        <div className="pf-line">Phần mềm quản lý phòng khám</div>
      </div>
    </section>
  )
}
