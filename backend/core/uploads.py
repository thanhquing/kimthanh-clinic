"""File upload helpers — local filesystem storage for patient documents.

Layout on disk (relative to project root, configured by ``settings.UPLOAD_DIR``):

    uploads/
      patient_documents/
        <patient_id>/
          <uuid>.<ext>

Files are renamed to a random UUID so the original filename never appears in the
URL or on disk — prevents path-traversal and PII leakage in directory listings.
The original filename is preserved in the ``original_filename`` DB column for
display.
"""
from __future__ import annotations

import logging
import os
import re
import uuid
from pathlib import Path
from typing import Tuple

from fastapi import UploadFile

from backend.core.config import settings

logger = logging.getLogger(__name__)


_FILENAME_SAFE_RE = re.compile(r"[^A-Za-z0-9._-]+")


def _root() -> Path:
    """Resolve the upload directory; create it if missing."""
    base = Path(settings.UPLOAD_DIR)
    if not base.is_absolute():
        # Resolve relative to repo root (parent of `backend/`).
        base = Path(__file__).resolve().parents[2] / base
    base.mkdir(parents=True, exist_ok=True)
    return base


def _safe_ext(filename: str) -> str:
    """Return a lowercased extension (incl. leading dot) or empty string."""
    _, ext = os.path.splitext(filename or "")
    ext = ext.lower()
    if ext and not _FILENAME_SAFE_RE.search(ext):
        return ext
    return ""


def validate_upload(file: UploadFile, size_bytes: int) -> None:
    """Raise ValueError if the upload violates allow-list or max-size."""
    ext = _safe_ext(file.filename or "")
    if ext not in {e.lower() for e in settings.ALLOWED_UPLOAD_EXTENSIONS}:
        raise ValueError(
            f"Định dạng file không được phép ({ext or 'unknown'}). "
            f"Chỉ chấp nhận: {', '.join(settings.ALLOWED_UPLOAD_EXTENSIONS)}"
        )
    if size_bytes <= 0:
        raise ValueError("File rỗng")
    if size_bytes > settings.MAX_UPLOAD_SIZE:
        max_mb = settings.MAX_UPLOAD_SIZE // (1024 * 1024)
        raise ValueError(f"File quá lớn (>{max_mb}MB)")


def save_patient_document(patient_id: int, file: UploadFile, content: bytes) -> Tuple[str, str]:
    """Persist ``content`` to disk under the patient's folder. Returns ``(stored_filename, relative_path)``.

    ``relative_path`` is what should be saved in ``PatientDocument.file_path`` — it is
    relative to ``settings.UPLOAD_DIR`` so the storage backend can be swapped later
    (S3, GCS, …) by just reinterpreting the prefix.
    """
    ext = _safe_ext(file.filename or "")
    stored = f"{uuid.uuid4().hex}{ext}"
    rel_path = os.path.join("patient_documents", str(patient_id), stored)
    abs_path = _root() / rel_path
    abs_path.parent.mkdir(parents=True, exist_ok=True)
    with open(abs_path, "wb") as fh:
        fh.write(content)
    return stored, rel_path


def resolve_document_path(relative_path: str) -> Path:
    """Return the absolute Path for a stored document. Raises if it escapes the upload root."""
    root = _root().resolve()
    candidate = (root / relative_path).resolve()
    # Defense in depth: reject paths that escape the configured root (path traversal).
    try:
        candidate.relative_to(root)
    except ValueError as exc:
        raise FileNotFoundError("File path is outside the upload directory") from exc
    if not candidate.exists() or not candidate.is_file():
        raise FileNotFoundError(str(candidate))
    return candidate


def delete_document_file(relative_path: str) -> None:
    """Best-effort delete; missing files are ignored so the DB row removal still proceeds."""
    try:
        abs_path = resolve_document_path(relative_path)
        abs_path.unlink(missing_ok=True)
    except FileNotFoundError:
        logger.warning("Patient document already missing on disk: %s", relative_path)
