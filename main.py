import os
import uuid
from pathlib import Path

from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from pdf_service import generate_thumbnails, add_blank_pages, merge_pages

UPLOAD_DIR = Path(__file__).parent / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

app = FastAPI(title="PDF Tools")

# Store uploaded file paths keyed by file_id
_files: dict[str, Path] = {}


class BlankPageRequest(BaseModel):
    file_id: str
    positions: list[int]  # 1-based page numbers


class MergePageItem(BaseModel):
    file_id: str
    page_index: int  # 0-based


class MergeRequest(BaseModel):
    pages: list[MergePageItem]


@app.post("/api/upload")
async def upload_pdf(file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(400, "Please upload a PDF file.")

    file_id = uuid.uuid4().hex[:12]
    save_path = UPLOAD_DIR / f"{file_id}.pdf"

    content = await file.read()
    save_path.write_bytes(content)
    _files[file_id] = save_path

    thumbnails = generate_thumbnails(str(save_path))

    return {
        "file_id": file_id,
        "page_count": len(thumbnails),
        "thumbnails": thumbnails,
    }


@app.post("/api/add-blank-pages")
async def api_add_blank_pages(req: BlankPageRequest):
    pdf_path = _files.get(req.file_id)
    if not pdf_path or not pdf_path.exists():
        raise HTTPException(404, "File not found. Please upload again.")

    buf = add_blank_pages(str(pdf_path), req.positions)
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=blank_pages_added.pdf"},
    )


@app.post("/api/merge")
async def api_merge(req: MergeRequest):
    pages_info = []
    for item in req.pages:
        pdf_path = _files.get(item.file_id)
        if not pdf_path or not pdf_path.exists():
            raise HTTPException(404, f"File {item.file_id} not found.")
        pages_info.append({"file_path": str(pdf_path), "page_index": item.page_index})

    buf = merge_pages(pages_info)
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=merged.pdf"},
    )


# Mount static files last so API routes take priority
app.mount("/", StaticFiles(directory=Path(__file__).parent / "static", html=True), name="static")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
