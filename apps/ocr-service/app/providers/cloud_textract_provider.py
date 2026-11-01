import logging
from typing import Optional
from app.config import settings
from app.providers.base_provider import BaseOcrProvider
from app.providers.tesseract_provider import TesseractProvider
from app.schemas.ocr_schema import OcrProcessResponse

logger = logging.getLogger("certischolar.ocr.cloud")

class CloudTextractProvider(BaseOcrProvider):
    """
    Cloud OCR provider integrating with AWS Textract (or Google Document AI).
    Features automatic fallback to TesseractProvider when cloud credentials are unconfigured.
    """

    def __init__(self):
        self.fallback_provider = TesseractProvider()
        self.has_credentials = bool(settings.AWS_ACCESS_KEY_ID and settings.AWS_SECRET_ACCESS_KEY)

    @property
    def provider_name(self) -> str:
        return "aws-textract"

    def is_available(self) -> bool:
        return self.has_credentials or self.fallback_provider.is_available()

    def process_document(
        self,
        file_bytes: bytes,
        mime_type: str,
        document_id: Optional[str] = None
    ) -> OcrProcessResponse:
        if not self.has_credentials:
            logger.info("AWS Textract credentials not provided. Gracefully falling back to Tesseract OCR engine.")
            res = self.fallback_provider.process_document(file_bytes, mime_type, document_id)
            res.provider = f"{self.provider_name}-fallback ({res.provider})"
            res.metadata["cloud_fallback"] = True
            return res

        # Production cloud path (when AWS credentials exist)
        try:
            import boto3
            client = boto3.client(
                "textract",
                region_name=settings.AWS_REGION,
                aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
                aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY
            )
            response = client.detect_document_text(Document={"Bytes": file_bytes})
            # Parse AWS Textract Blocks
            return self._parse_textract_response(response, document_id)
        except Exception as e:
            logger.error(f"AWS Textract call failed: {e}. Executing fallback.")
            res = self.fallback_provider.process_document(file_bytes, mime_type, document_id)
            res.provider = f"{self.provider_name}-fallback ({res.provider})"
            res.metadata["cloud_error"] = str(e)
            return res

    def _parse_textract_response(self, textract_data: dict, document_id: Optional[str]) -> OcrProcessResponse:
        # Stub parser mapping Textract Blocks to CertiScholar OcrPage / Lines / Words
        full_text_lines = []
        for block in textract_data.get("Blocks", []):
            if block["BlockType"] == "LINE":
                full_text_lines.append(block.get("Text", ""))

        full_text = "\n".join(full_text_lines)
        return OcrProcessResponse(
            success=True,
            document_id=document_id,
            provider="aws-textract",
            execution_time_ms=0,
            total_pages=1,
            full_text=full_text,
            pages=[],
            average_confidence=0.98,
            metadata={"cloud": "aws-textract"}
        )
