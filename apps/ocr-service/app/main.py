import logging
from typing import Optional
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.schemas.ocr_schema import OcrProcessResponse
from app.services.ocr_service import ocr_service

logging.basicConfig(level=settings.LOG_LEVEL.upper())
logger = logging.getLogger("certischolar.ocr.api")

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

@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "certischolar-ocr-service",
        "version": "1.0.0",
        "active_provider": settings.OCR_PROVIDER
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

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host=settings.HOST, port=settings.PORT, reload=False)
