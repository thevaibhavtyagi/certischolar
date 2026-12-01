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
    """Lazy-initializing OCR engine router minimizing idle RAM on 512MB hosts."""

    def __init__(self):
        self._rapidocr: Optional[RapidOcrProvider] = None
        self._tesseract: Optional[TesseractProvider] = None
        self._cloud: Optional[CloudTextractProvider] = None
        self._mock: Optional[MockOcrProvider] = None

    def _get_rapidocr(self) -> RapidOcrProvider:
        if self._rapidocr is None:
            self._rapidocr = RapidOcrProvider()
        return self._rapidocr

    def _get_tesseract(self) -> TesseractProvider:
        if self._tesseract is None:
            self._tesseract = TesseractProvider()
        return self._tesseract

    def _get_cloud(self) -> CloudTextractProvider:
        if self._cloud is None:
            self._cloud = CloudTextractProvider()
        return self._cloud

    def _get_mock(self) -> MockOcrProvider:
        if self._mock is None:
            self._mock = MockOcrProvider()
        return self._mock

    def loaded_providers(self):
        loaded = []
        if self._rapidocr is not None and self._rapidocr.is_available():
            loaded.append("rapidocr")
        if self._tesseract is not None:
            loaded.append("tesseract")
        if self._cloud is not None:
            loaded.append("cloud")
        if self._mock is not None:
            loaded.append("mock")
        return loaded

    def get_provider(self, provider_name: Optional[str] = None) -> BaseOcrProvider:
        name = (provider_name or settings.OCR_PROVIDER).lower().strip()
        if name in ("mock", "simulated", "mock-ocr"):
            return self._get_mock()
        if name in ("cloud", "aws", "textract", "aws-textract"):
            return self._get_cloud()
        if name in ("tesseract",):
            tess = self._get_tesseract()
            if tess.is_available():
                return tess
            logger.warning("Tesseract engine not found on host. Auto-routing to RapidOCR engine.")
            return self._get_rapidocr()
        # Default engine: RapidOCR (high-accuracy ONNX, accurate bboxes)
        rapid = self._get_rapidocr()
        if rapid.is_available():
            return rapid
        return self._get_tesseract()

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
