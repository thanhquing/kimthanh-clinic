import sys
import os
from datetime import datetime, timedelta

# Add repo root to path so we can import `backend.*` when run as a script
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')))

from backend.core.database import SessionLocal
from backend.models.doctor import Doctor
from backend.models.patient import Patient, GenderEnum
from backend.models.appointment import Appointment, AppointmentStatusEnum

def seed_data():
    db = SessionLocal()
    try:
        print("🌱 Đang tạo Seed Data cho Màn hình số chờ...")
        
        # 1. Lấy hoặc tạo Bác sĩ
        doctor = db.query(Doctor).first()
        if not doctor:
            doctor = Doctor(
                doctor_id="DOC-999",
                first_name="Nguyễn Văn",
                last_name="A",
                specialization="Nội tổng hợp",
                qualification="Thạc sĩ, Bác sĩ",
                license_number="CCHN-123456",
                phone="0901234567",
                email="doctor.a@kimthanh.com",
                is_active=True
            )
            db.add(doctor)
            db.commit()
            db.refresh(doctor)
            print(f"✅ Đã tạo Bác sĩ: {doctor.last_name} {doctor.first_name} (ID: {doctor.id})")
        else:
            print(f"✅ Dùng Bác sĩ có sẵn: {doctor.last_name} {doctor.first_name} (ID: {doctor.id})")

        # 2. Tạo một vài bệnh nhân mẫu
        patients = db.query(Patient).limit(6).all()
        if len(patients) < 6:
            names = ["Trần Thị B", "Lê Văn C", "Phạm Thị D", "Hoàng Văn E", "Vũ Thị F", "Ngô Văn G"]
            for i, name in enumerate(names):
                parts = name.split(" ")
                p = Patient(
                    patient_id=f"PAT-90{i}",
                    first_name=" ".join(parts[1:]),
                    last_name=parts[0],
                    date_of_birth=datetime(1990 + i, 1, 1).date(),
                    gender=GenderEnum.male if i % 2 != 0 else GenderEnum.female,
                    address="Hà Nội",
                    phone=f"091234567{i}"
                )
                db.add(p)
            db.commit()
            patients = db.query(Patient).limit(6).all()
            print("✅ Đã tạo 6 bệnh nhân mẫu")

        # 3. Tạo Lịch khám cho ngày HÔM NAY (xóa lịch cũ trong ngày nếu có để test sạch sẽ)
        now = datetime.now()
        start_of_day = now.replace(hour=0, minute=0, second=0, microsecond=0)
        
        # Xóa lịch cũ của bác sĩ này hôm nay để làm lại
        db.query(Appointment).filter(
            Appointment.doctor_id == doctor.id,
            Appointment.scheduled_datetime >= start_of_day
        ).delete()
        db.commit()

        # Tạo các ca khám theo kịch bản:
        appointments_data = [
            # 1. Đang khám
            {
                "patient": patients[0],
                "status": AppointmentStatusEnum.IN_PROGRESS,
                "queue_type": "NORMAL",
                "queue_number": "KT-001",
                "check_in_time": now - timedelta(minutes=20)
            },
            # 2. Đã đến, Hàng đợi Ưu tiên, đến 5 phút trước
            {
                "patient": patients[1],
                "status": AppointmentStatusEnum.SCHEDULED,
                "queue_type": "PRIORITY",
                "queue_number": "KT-101",
                "check_in_time": now - timedelta(minutes=5)
            },
            # 3. Đã đến, Hàng đợi Bình thường, đến 15 phút trước (Đến sớm hơn nhưng vì NORMAL nên phải xếp sau PRIORITY)
            {
                "patient": patients[2],
                "status": AppointmentStatusEnum.SCHEDULED,
                "queue_type": "NORMAL",
                "queue_number": "KT-002",
                "check_in_time": now - timedelta(minutes=15)
            },
            # 4. Đã đến, Hàng đợi Ưu tiên, vừa đến 1 phút trước
            {
                "patient": patients[3],
                "status": AppointmentStatusEnum.SCHEDULED,
                "queue_type": "PRIORITY",
                "queue_number": "KT-102",
                "check_in_time": now - timedelta(minutes=1)
            },
            # 5. Đã đến, Hàng đợi Bình thường, đến 2 phút trước
            {
                "patient": patients[4],
                "status": AppointmentStatusEnum.SCHEDULED,
                "queue_type": "NORMAL",
                "queue_number": "KT-003",
                "check_in_time": now - timedelta(minutes=2)
            },
            # 6. Lịch chiều nay, chưa đến (check_in_time = None) -> Sẽ KHÔNG hiện lên màn hình
            {
                "patient": patients[5],
                "status": AppointmentStatusEnum.SCHEDULED,
                "queue_type": "NORMAL",
                "queue_number": "KT-004",
                "check_in_time": None
            }
        ]

        for i, data in enumerate(appointments_data):
            appt = Appointment(
                appointment_id=f"APP-90{i}",
                patient_id=data["patient"].id,
                doctor_id=doctor.id,
                scheduled_datetime=now,
                reason="Khám tổng quát",
                status=data["status"],
                queue_type=data["queue_type"],
                queue_number=data["queue_number"],
                check_in_time=data["check_in_time"],
                booking_channel="WEB",
                is_paid=(data["queue_type"] == "PRIORITY")
            )
            db.add(appt)
        
        db.commit()
        print("✅ Đã tạo xong dữ liệu lịch khám mô phỏng Hàng đợi!")
        print(f"\n👉 Lệnh test Frontend: Mở trình duyệt vào http://localhost:3000/display/{doctor.id}")
        print("    Bạn sẽ thấy:")
        print(f"    - Đang khám: {patients[0].last_name} {patients[0].first_name} (KT-001)")
        print(f"    - Chờ 1 (Ưu tiên): {patients[1].last_name} {patients[1].first_name} (KT-101)")
        print(f"    - Chờ 2 (Ưu tiên): {patients[3].last_name} {patients[3].first_name} (KT-102)")
        print(f"    - Chờ 3 (Thường): {patients[2].last_name} {patients[2].first_name} (KT-002)")
        print(f"    - Chờ 4 (Thường): {patients[4].last_name} {patients[4].first_name} (KT-003)")
        
    except Exception as e:
        print(f"❌ Lỗi khi seed data: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    seed_data()
