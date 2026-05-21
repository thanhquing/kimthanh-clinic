"""
Queue Service - Dịch vụ quản lý hàng đợi khám bệnh.

Cung cấp:
- Sinh số thứ tự hàng đợi (reset hàng ngày)
- Tạo mã QR cho lịch hẹn
"""
from datetime import datetime, date
from sqlalchemy.orm import Session
from sqlalchemy import func as sql_func
from backend.models.appointment import Appointment
import base64
import io
import logging

logger = logging.getLogger(__name__)


def generate_queue_number(db: Session, prefix: str = 'KT') -> str:
    """Sinh số thứ tự hàng đợi, reset hàng ngày.

    Truy vấn số thứ tự lớn nhất trong ngày hiện tại rồi tăng thêm 1.
    Ví dụ: KT-001, KT-002, ...

    Args:
        db: Database session
        prefix: Tiền tố cho số hàng đợi (mặc định: 'KT')

    Returns:
        Chuỗi số thứ tự hàng đợi, VD: "KT-001"
    """
    today = date.today()
    today_start = datetime.combine(today, datetime.min.time())
    today_end = datetime.combine(today, datetime.max.time())

    # Lấy số thứ tự lớn nhất trong ngày
    max_queue = db.query(
        sql_func.max(Appointment.queue_number)
    ).filter(
        Appointment.queue_number.isnot(None),
        Appointment.created_at >= today_start,
        Appointment.created_at <= today_end,
    ).scalar()

    if max_queue and '-' in max_queue:
        try:
            current_number = int(max_queue.split('-')[1])
        except (ValueError, IndexError):
            current_number = 0
    else:
        current_number = 0

    next_number = current_number + 1
    return f"{prefix}-{next_number:03d}"


def generate_booking_qr(appointment_id: str, base_url: str = '') -> str:
    """Tạo mã QR dưới dạng base64 PNG cho check-in lịch hẹn.

    Args:
        appointment_id: Mã lịch hẹn (VD: "A20260520ABCDEF")
        base_url: URL gốc của ứng dụng

    Returns:
        Chuỗi base64 của ảnh QR code PNG
    """
    checkin_url = f"{base_url}/public/checkin/{appointment_id}"

    try:
        import qrcode

        qr = qrcode.QRCode(
            version=1,
            error_correction=qrcode.constants.ERROR_CORRECT_M,
            box_size=10,
            border=4,
        )
        qr.add_data(checkin_url)
        qr.make(fit=True)

        img = qr.make_image(fill_color="black", back_color="white")
        buffer = io.BytesIO()
        img.save(buffer, format='PNG')
        buffer.seek(0)

        qr_base64 = base64.b64encode(buffer.getvalue()).decode('utf-8')
        return f"data:image/png;base64,{qr_base64}"

    except ImportError:
        logger.warning("qrcode library not installed. Returning placeholder.")
        # Trả về chuỗi placeholder nếu chưa cài thư viện qrcode
        placeholder = base64.b64encode(
            f"QR_PLACEHOLDER:{checkin_url}".encode('utf-8')
        ).decode('utf-8')
        return f"data:text/plain;base64,{placeholder}"
