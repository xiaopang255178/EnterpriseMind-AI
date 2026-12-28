"""文档解析与文本清洗：PDF(PyMuPDF) / DOCX(python-docx) / TXT。"""
import re

from app.services.storage import get_object


def _clean_text(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def parse_pdf(data: bytes) -> str:
    import fitz  # PyMuPDF

    doc = fitz.open(stream=data, filetype="pdf")
    try:
        pages = [page.get_text("text") for page in doc]
    finally:
        doc.close()
    return _clean_text("\n\n".join(pages))


def parse_docx(data: bytes) -> str:
    import docx  # python-docx

    document = docx.Document(__import__("io").BytesIO(data))
    paragraphs = [p.text for p in document.paragraphs if p.text.strip()]
    return _clean_text("\n\n".join(paragraphs))


def parse_txt(data: bytes) -> str:
    for encoding in ("utf-8", "gbk", "latin-1"):
        try:
            text = data.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    return _clean_text(text)


def parse_document(storage_key: str, file_type: str) -> str:
    data = get_object(storage_key)
    file_type = file_type.lower()
    if file_type == "pdf":
        return parse_pdf(data)
    if file_type == "docx":
        return parse_docx(data)
    if file_type == "txt":
        return parse_txt(data)
    raise ValueError(f"不支持的文件类型: {file_type}")
