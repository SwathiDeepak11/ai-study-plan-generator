import io
import re
from pathlib import Path

from fastapi import HTTPException, UploadFile

from app.config import settings

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}
MAX_CHARACTERS = 60000


def _read_pdf(data: bytes) -> str:
    import pdfplumber

    with pdfplumber.open(io.BytesIO(data)) as pdf:
        return "\n".join((page.extract_text() or "") for page in pdf.pages)


def _read_docx(data: bytes) -> str:
    from docx import Document

    document = Document(io.BytesIO(data))
    lines = [paragraph.text for paragraph in document.paragraphs]
    for table in document.tables:
        for row in table.rows:
            lines.append(" | ".join(cell.text.strip() for cell in row.cells))
    return "\n".join(lines)


def extract_text(upload: UploadFile) -> str:
    """Reads a PDF, Word (.docx) or .txt upload and returns clean plain text."""
    extension = Path(upload.filename or "").suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(400, "Unsupported file type. Upload a PDF, a Word (.docx) file or a .txt file.")

    limit = settings.max_upload_mb * 1024 * 1024
    data = upload.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, f"The file is too large. The limit is {settings.max_upload_mb} MB.")
    if not data:
        raise HTTPException(400, "The file is empty.")

    try:
        if extension == ".pdf":
            text = _read_pdf(data)
        elif extension == ".docx":
            text = _read_docx(data)
        else:
            text = data.decode("utf-8", errors="ignore")
    except Exception:
        raise HTTPException(400, "Could not read this file. Make sure it is not damaged or password protected.")

    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    if not text:
        raise HTTPException(
            422, "No readable text found. Scanned PDFs (pictures of pages) are not supported. Paste the text instead."
        )
    return text[:MAX_CHARACTERS]