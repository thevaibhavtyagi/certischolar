import logging
from typing import Optional
from app.providers.base_provider import BaseOcrProvider
from app.schemas.ocr_schema import (
    BoundingBox,
    OcrWordToken,
    OcrLine,
    OcrPage,
    OcrProcessResponse
)

logger = logging.getLogger("certischolar.ocr.mock")

class MockOcrProvider(BaseOcrProvider):
    """
    Explicitly identified Mock OCR Provider for controlled development and testing environments.
    Strictly forbidden in production verification pipelines.
    """

    @property
    def provider_name(self) -> str:
        return "mock-simulated-ocr"

    def is_available(self) -> bool:
        return True

    def process_document(
        self,
        file_bytes: bytes,
        mime_type: str,
        document_id: Optional[str] = None
    ) -> OcrProcessResponse:
        logger.warning(
            f"Using SIMULATED MockOcrProvider for document {document_id}. "
            "This provider is for testing/dev only and must never be used in production."
        )

        sample_text = "SIMULATED TEST MARKSHEET - CONTROLLED TEST ENVIRONMENT\nROLL NO: MOCK-2026-001\nTOTAL: 90%"
        words = [
            OcrWordToken(text="SIMULATED", confidence=1.0, bbox=BoundingBox(x=0.05, y=0.05, width=0.15, height=0.04)),
            OcrWordToken(text="TEST", confidence=1.0, bbox=BoundingBox(x=0.22, y=0.05, width=0.10, height=0.04)),
            OcrWordToken(text="MARKSHEET", confidence=1.0, bbox=BoundingBox(x=0.34, y=0.05, width=0.18, height=0.04)),
        ]
        line = OcrLine(
            text="SIMULATED TEST MARKSHEET",
            confidence=1.0,
            bbox=BoundingBox(x=0.05, y=0.05, width=0.50, height=0.04),
            words=words
        )
        page = OcrPage(
            page_number=1,
            width=612,
            height=792,
            text=sample_text,
            lines=[line]
        )

        return OcrProcessResponse(
            success=True,
            document_id=document_id,
            provider="mock-simulated-ocr",
            execution_time_ms=10,
            total_pages=1,
            full_text=sample_text,
            pages=[page],
            average_confidence=1.0,
            metadata={
                "simulated": True,
                "environment": "testing",
                "warning": "SIMULATED OCR RESULT - NOT GENUINE RECOGNITION"
            }
        )
