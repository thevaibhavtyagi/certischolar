import logging
from typing import Optional
from app.config import settings
from app.providers.base_provider import BaseOcrProvider
from app.providers.rapidocr_provider import RapidOcrProvider
from app.providers.tesseract_provider import TesseractProvider
from app.providers.cloud_textract_provider import CloudTextractProvider
from app.providers.mock_provider import MockOcrProvider
from app.schemas.ocr_schema import OcrProcessResponse

logger = logging.getLogger("certischolar.ocr.service")

class OcrService:
    def __init__(self):
        self._rapidocr = RapidOcrProvider()
        self._tesseract = TesseractProvider()
        self._cloud = CloudTextractProvider()
        self._mock = MockOcrProvider()

    def get_provider(self, provider_name: Optional[str] = None) -> BaseOcrProvider:
        name = (provider_name or settings.OCR_PROVIDER).lower()
        if name in ("mock", "simulated", "mock-ocr"):
            return self._mock
        if name in ("cloud", "aws", "textract", "aws-textract"):
            return self._cloud
        if name in ("tesseract",):
            if self._tesseract.is_available():
                return self._tesseract
            logger.warning("Tesseract engine not found on host. Auto-routing to RapidOCR engine.")
            return self._rapidocr
        # Default local engine is RapidOCR (highest accuracy, ONNX self-contained, robust)
        if self._rapidocr.is_available():
            return self._rapidocr
        return self._tesseract

    def process(
        self,
        file_bytes: bytes,
        mime_type: str,
        document_id: Optional[str] = None,
        provider_name: Optional[str] = None
    ) -> OcrProcessResponse:
        provider = self.get_provider(provider_name)
        return provider.process_document(file_bytes, mime_type, document_id)

ocr_service = OcrService()
