"""Patient documents router — list / upload / download / delete (TASK-UI-10)."""
import logging
import mimetypes
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from backend import audit, models, schemas
from backend.core import database
from backend.core import error_codes as E
from backend.core import responses as R
from backend.core import permissions as perms
from backend.core import uploads
from backend.exceptions import AppError

router = APIRouter(prefix="/patients", tags=["Patient Documents"])
logger = logging.getLogger(__name__)


def _get_patient_or_empty(db: Session, patient_id: int) -> Optional[models.Patient]:
    return db.query(models.Patient).filter(models.Patient.id == patient_id).first()


@router.get(
    "/{patient_id}/documents",
    response_model=schemas.StandardResponse[List[schemas.PatientDocument]],
)
async def list_patient_documents(
    patient_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.PATIENT_DOCUMENTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """List all documents for a patient (most recent first)."""
    patient = _get_patient_or_empty(db, patient_id)
    if not patient:
        return R.empty()

    rows = (
        db.query(models.PatientDocument)
        .filter(models.PatientDocument.patient_id == patient_id)
        .order_by(models.PatientDocument.uploaded_at.desc())
        .all()
    )
    return R.ok(rows)


@router.post(
    "/{patient_id}/documents",
    response_model=schemas.StandardResponse[schemas.PatientDocument],
    status_code=201,
)
async def upload_patient_document(
    patient_id: int,
    file: UploadFile = File(...),
    document_type: str = Form("general"),
    description: Optional[str] = Form(None),
    current_user: models.User = Depends(perms.require_permission(perms.PATIENT_DOCUMENTS_UPLOAD)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Upload a document (PDF / image) for a patient.

    Validates extension + max-size, renames to a UUID, and stores under
    ``uploads/patient_documents/<patient_id>/``.
    """
    patient = _get_patient_or_empty(db, patient_id)
    if not patient:
        raise AppError(E.VALIDATION, "Patient not found")

    # Read up to MAX+1 to detect oversize streams without buffering more than necessary.
    content = await file.read()
    try:
        uploads.validate_upload(file, len(content))
    except ValueError as exc:
        raise AppError(E.VALIDATION, str(exc))

    stored, rel_path = uploads.save_patient_document(patient_id, file, content)

    doc = models.PatientDocument(
        patient_id=patient_id,
        filename=stored,
        original_filename=(file.filename or stored)[:255],
        file_path=rel_path,
        document_type=document_type[:50] or "general",
        description=description,
        file_size=len(content),
        uploaded_by=current_user.id,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    try:
        audit.AuditLogger.log_create(
            db, current_user.id, "patient_documents", doc.id,
            {
                "patient_id": patient_id,
                "filename": doc.filename,
                "original_filename": doc.original_filename,
                "document_type": doc.document_type,
                "file_size": doc.file_size,
            },
            request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for patient_documents: %s", exc)

    return R.ok(doc)


@router.get("/{patient_id}/documents/{doc_id}/download")
async def download_patient_document(
    patient_id: int,
    doc_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.PATIENT_DOCUMENTS_VIEW)),
    db: Session = Depends(database.get_db),
):
    """Stream the binary content of a patient document with its original filename."""
    doc = (
        db.query(models.PatientDocument)
        .filter(
            models.PatientDocument.id == doc_id,
            models.PatientDocument.patient_id == patient_id,
        )
        .first()
    )
    if not doc:
        raise AppError(E.VALIDATION, "Document not found", http_status=404)

    try:
        abs_path = uploads.resolve_document_path(doc.file_path)
    except FileNotFoundError:
        raise AppError(E.VALIDATION, "File missing on disk", http_status=410)

    media_type, _ = mimetypes.guess_type(doc.original_filename)
    return FileResponse(
        path=str(abs_path),
        media_type=media_type or "application/octet-stream",
        filename=doc.original_filename,
    )


@router.delete(
    "/{patient_id}/documents/{doc_id}",
    response_model=schemas.StandardResponse[None],
)
async def delete_patient_document(
    patient_id: int,
    doc_id: int,
    current_user: models.User = Depends(perms.require_permission(perms.PATIENT_DOCUMENTS_DELETE)),
    db: Session = Depends(database.get_db),
    request: Request = None,
):
    """Hard-delete a document (DB row + file on disk)."""
    doc = (
        db.query(models.PatientDocument)
        .filter(
            models.PatientDocument.id == doc_id,
            models.PatientDocument.patient_id == patient_id,
        )
        .first()
    )
    if not doc:
        return R.empty()

    old_values = {
        "patient_id": doc.patient_id,
        "filename": doc.filename,
        "original_filename": doc.original_filename,
        "document_type": doc.document_type,
    }
    file_path = doc.file_path

    db.delete(doc)
    db.commit()

    uploads.delete_document_file(file_path)

    try:
        audit.AuditLogger.log_delete(
            db, current_user.id, "patient_documents", doc_id, old_values, request,
        )
    except Exception as exc:
        logger.error("Audit logging failed for patient_documents delete: %s", exc)

    return R.ok()
