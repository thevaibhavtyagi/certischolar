from abc import ABC, abstractmethod
from typing import Optional
from app.schemas.ocr_schema import OcrProcessResponse

class BaseOcrProvider(ABC):
    """
    Abstract base class for all CertiScholar OCR providers.
    Supports local self-hosted engines (Tesseract, Native PDF) and Cloud Document AI (AWS Textract, Google Document AI).
    """

    @property
    @abstractmethod
    def provider_name(self) -> str:
        """Name of the OCR provider engine."""
        pass

    @abstractmethod
    def is_available(self) -> bool:
        """Checks if the provider is configured and operational."""
        pass

    @abstractmethod
    def process_document(
        self,
        file_bytes: bytes,
        mime_type: str,
        document_id: Optional[str] = None
    ) -> OcrProcessResponse:
        """
        Executes OCR on document binary.
        Preserves page-level text, line/word bounding boxes, and confidence scores.
        """
        pass
