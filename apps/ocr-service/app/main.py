import asyncio
import gc
import logging
from typing import Optional
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.schemas.ocr_schema import OcrProcessResponse
from app.services.ocr_service import ocr_service

logging.basicConfig(level=settings.LOG_LEVEL.upper())
logger = logging.getLogger("certischolar.ocr.api")

# Serialize heavy OCR/PDF-rendering operations to avoid concurrent RAM spikes on 512 MB hosts
_heavy_op_semaphore = asyncio.Semaphore(1)

app = FastAPI(
    title="CertiScholar OCR Microservice",
    version="1.0.0",
    description="Dedicated Track J Python OCR & spatial text extraction service for CertiScholar"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/", summary="Root status and documentation entry point")
def root():
    return {
        "service": "CertiScholar OCR Microservice",
        "status": "operational",
        "version": "1.0.0",
        "active_provider": settings.OCR_PROVIDER,
        "docs_url": "http://localhost:8000/docs",
        "redoc_url": "http://localhost:8000/redoc",
        "health_url": "http://localhost:8000/health",
        "description": "Dedicated Track J Python OCR & spatial text extraction service for CertiScholar"
    }

@app.get("/favicon.ico", include_in_schema=False)
def favicon():
    from fastapi.responses import Response
    return Response(status_code=204)

@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "certischolar-ocr-service",
        "version": "1.0.0",
        "active_provider": settings.OCR_PROVIDER,
        "loaded_providers": ocr_service.loaded_providers(),
    }

@app.post(
    "/api/v1/ocr/process",
    response_model=OcrProcessResponse,
    status_code=status.HTTP_200_OK,
    summary="Process document for OCR text and token extraction"
)
async def process_document_ocr(
    file: UploadFile = File(..., description="Document binary (PDF, JPEG, PNG)"),
    document_id: Optional[str] = Form(None, description="Optional CertiScholar document ID"),
    provider: Optional[str] = Form(None, description="Optional override for OCR provider")
):
    if not file:
        raise HTTPException(status_code=400, detail="Document file is required")

    try:
        file_bytes = await file.read()
        if not file_bytes:
            raise HTTPException(status_code=400, detail="Empty document payload received")

        mime_type = file.content_type or "application/octet-stream"
        logger.info(
            f"Received OCR processing request for doc={document_id}, "
            f"filename={file.filename}, mime={mime_type}, bytes={len(file_bytes)}"
        )

        async with _heavy_op_semaphore:
            response = ocr_service.process(
                file_bytes=file_bytes,
                mime_type=mime_type,
                document_id=document_id,
                provider_name=provider
            )

        return response
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"OCR processing failed for document {document_id}: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"OCR execution failure: {str(e)}"
        )

@app.post(
    "/api/v1/ocr/render-preview",
    status_code=status.HTTP_200_OK,
    summary="Render Page 1 of PDF or pass-through image as high-res PNG preview"
)
async def render_document_preview(
    file: UploadFile = File(..., description="Document binary (PDF or Image)"),
    page_number: int = Form(1, description="Page index (1-based)")
):
    from fastapi.responses import Response
    if not file:
        raise HTTPException(status_code=400, detail="Document file is required")

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Empty document payload received")

    mime = (file.content_type or "").lower()
    is_pdf = mime == "application/pdf" or file_bytes.startswith(b"%PDF") or file.filename.lower().endswith(".pdf")

    headers = {
        "Cross-Origin-Resource-Policy": "cross-origin",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=86400",
        "Access-Control-Expose-Headers": "X-Total-Pages, X-Current-Page",
    }

    if is_pdf:
        doc = None
        try:
            import pymupdf
            async with _heavy_op_semaphore:
                doc = pymupdf.open(stream=file_bytes, filetype="pdf")
                total_pages = len(doc)
                if total_pages == 0:
                    raise HTTPException(status_code=400, detail="PDF has 0 pages")
                p_idx = max(0, min(total_pages - 1, page_number - 1))
                page = doc[p_idx]
                pix = page.get_pixmap(dpi=150)
                png_bytes = pix.tobytes("png")
                del pix
                headers["X-Total-Pages"] = str(total_pages)
                headers["X-Current-Page"] = str(p_idx + 1)
                return Response(content=png_bytes, media_type="image/png", headers=headers)
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"PDF rendering failed: {e}", exc_info=True)
            raise HTTPException(status_code=500, detail=f"Failed to render PDF page: {e}")
        finally:
            if doc is not None:
                doc.close()
            gc.collect()
    else:
        # Normalize EXIF orientation so raster preview coordinates match OCR pixel coordinates 1:1
        headers["X-Total-Pages"] = "1"
        headers["X-Current-Page"] = "1"
        try:
            import io
            from PIL import Image, ImageOps
            pil_img = Image.open(io.BytesIO(file_bytes))
            exif_orientation = pil_img.getexif().get(274, 1)
            if exif_orientation != 1:
                transposed = ImageOps.exif_transpose(pil_img).convert("RGB")
                out_buf = io.BytesIO()
                transposed.save(out_buf, format="PNG")
                return Response(content=out_buf.getvalue(), media_type="image/png", headers=headers)
        except Exception:
            pass
        return Response(content=file_bytes, media_type=mime or "image/jpeg", headers=headers)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host=settings.HOST, port=settings.PORT, reload=False)
