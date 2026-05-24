import base64
import io
import fitz  # PyMuPDF


def generate_thumbnails(pdf_path: str, dpi: int = 150) -> list[str]:
    """Generate base64 PNG thumbnails for each page of a PDF."""
    doc = fitz.open(pdf_path)
    thumbnails = []
    zoom = dpi / 72
    matrix = fitz.Matrix(zoom, zoom)
    for page in doc:
        pix = page.get_pixmap(matrix=matrix)
        png_bytes = pix.tobytes("png")
        b64 = base64.b64encode(png_bytes).decode("utf-8")
        thumbnails.append(b64)
    doc.close()
    return thumbnails


def add_blank_pages(pdf_path: str, positions: list[int]) -> io.BytesIO:
    """Insert blank pages after the given 1-based page numbers.

    Args:
        pdf_path: Path to the source PDF.
        positions: 1-based page numbers after which to insert a blank page.
                   Duplicates are allowed (insert multiple blanks at same position).

    Returns:
        BytesIO buffer containing the new PDF.
    """
    from collections import Counter

    src = fitz.open(pdf_path)
    dst = fitz.open()  # new empty PDF

    # Get page size from first page for blank page dimensions
    page_rect = src[0].rect if len(src) > 0 else fitz.Rect(0, 0, 595, 842)  # A4 fallback

    insert_counts = Counter(positions)

    # Handle position 0: insert blanks at the beginning
    for _ in range(insert_counts.get(0, 0)):
        dst.new_page(width=page_rect.width, height=page_rect.height)

    for i, page in enumerate(src):
        dst.insert_pdf(src, from_page=i, to_page=i)
        # i is 0-based, positions are 1-based
        count = insert_counts.get(i + 1, 0)
        for _ in range(count):
            dst.new_page(width=page_rect.width, height=page_rect.height)

    buf = io.BytesIO()
    dst.save(buf)
    dst.close()
    src.close()
    buf.seek(0)
    return buf


def merge_pages(pages: list[dict]) -> io.BytesIO:
    """Merge selected pages from one or more PDFs into a new PDF.

    Args:
        pages: List of dicts with 'file_path' (str) and 'page_index' (0-based int).

    Returns:
        BytesIO buffer containing the merged PDF.
    """
    dst = fitz.open()

    for item in pages:
        src = fitz.open(item["file_path"])
        page_idx = item["page_index"]
        dst.insert_pdf(src, from_page=page_idx, to_page=page_idx)
        src.close()

    buf = io.BytesIO()
    dst.save(buf)
    dst.close()
    buf.seek(0)
    return buf
