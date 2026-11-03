import io
import time
import math
import logging
from typing import Optional, List
from PIL import Image
import pytesseract
from pytesseract import Output
import pypdf

from app.config import settings
from app.providers.base_provider import BaseOcrProvider
from app.services.image_preprocessor import ImagePreprocessor
from app.schemas.ocr_schema import (
    BoundingBox,
    OcrWordToken,
    OcrLine,
    OcrPage,
    OcrProcessResponse
)

logger = logging.getLogger("certischolar.ocr.tesseract")

class TesseractProvider(BaseOcrProvider):
    """
    Self-hosted local OCR engine supporting:
    - Multi-page digital PDFs with layout & bounding-box extraction via pypdf
    - Image deskewing and pre-processing via OpenCV
    - Optical character recognition via Tesseract (pytesseract)
    """

    def __init__(self):
        self._tesseract_cmd = settings.get_tesseract_cmd()
        try:
            pytesseract.pytesseract.tesseract_cmd = self._tesseract_cmd
        except Exception:
            pass

    @property
    def provider_name(self) -> str:
        return "tesseract"

    def is_available(self) -> bool:
        # Check if tesseract binary responds on host system
        try:
            pytesseract.get_tesseract_version()
            return True
        except Exception:
            return False

    def process_document(
        self,
        file_bytes: bytes,
        mime_type: str,
        document_id: Optional[str] = None
    ) -> OcrProcessResponse:
        start_time = time.perf_counter()

        if mime_type == "application/pdf" or file_bytes.startswith(b"%PDF"):
            response = self._process_pdf(file_bytes, document_id)
        else:
            response = self._process_image(file_bytes, document_id)

        elapsed_ms = int((time.perf_counter() - start_time) * 1000)
        response.execution_time_ms = elapsed_ms
        return response

    def _process_pdf(self, pdf_bytes: bytes, document_id: Optional[str]) -> OcrProcessResponse:
        reader = pypdf.PdfReader(io.BytesIO(pdf_bytes))
        total_pages = len(reader.pages)
        pages: List[OcrPage] = []
        full_text_list: List[str] = []
        all_confidences: List[float] = []

        for idx, page in enumerate(reader.pages, start=1):
            page_text = page.extract_text() or ""
            # Default PDF point dimensions (letter = 612x792)
            try:
                width = int(page.mediabox.width)
                height = int(page.mediabox.height)
            except Exception:
                width, height = 612, 792

            lines: List[OcrLine] = []
            raw_lines = page_text.splitlines()

            # If the PDF contains text lines, generate spatial tokens
            if raw_lines and any(line.strip() for line in raw_lines):
                line_count = len(raw_lines)
                for l_idx, raw_line in enumerate(raw_lines):
                    line_str = raw_line.strip()
                    if not line_str:
                        continue

                    # Normalized vertical approximation for extracted lines
                    y_norm = max(0.0, min(1.0, l_idx / max(1, line_count)))
                    line_h = max(0.01, min(0.1, 1.0 / max(1, line_count)))

                    words: List[OcrWordToken] = []
                    raw_words = line_str.split()
                    w_count = len(raw_words)

                    for w_idx, raw_word in enumerate(raw_words):
                        x_norm = max(0.0, min(1.0, w_idx / max(1, w_count)))
                        word_w = max(0.02, min(0.5, 0.8 / max(1, w_count)))

                        words.append(
                            OcrWordToken(
                                text=raw_word,
                                confidence=1.0,  # Native digital PDF text has 1.0 confidence
                                bbox=BoundingBox(
                                    x=round(x_norm, 4),
                                    y=round(y_norm, 4),
                                    width=round(word_w, 4),
                                    height=round(line_h, 4)
                                )
                            )
                        )
                        all_confidences.append(1.0)

                    lines.append(
                        OcrLine(
                            text=line_str,
                            confidence=1.0,
                            bbox=BoundingBox(
                                x=0.05,
                                y=round(y_norm, 4),
                                width=0.90,
                                height=round(line_h, 4)
                            ),
                            words=words
                        )
                    )
            else:
                # Scanned PDF page: attempt image extraction if images are embedded
                scanned_text = ""
                try:
                    for img_obj in page.images:
                        img_res = self._process_image(img_obj.data, document_id)
                        if img_res.full_text:
                            scanned_text += img_res.full_text + "\n"
                            lines.extend(img_res.pages[0].lines if img_res.pages else [])
                            if img_res.average_confidence:
                                all_confidences.append(img_res.average_confidence)
                except Exception as e:
                    logger.warning(f"Failed scanning embedded images in page {idx}: {e}")

                if scanned_text:
                    page_text = scanned_text

            full_text_list.append(page_text)
            pages.append(
                OcrPage(
                    page_number=idx,
                    width=width,
                    height=height,
                    text=page_text,
                    lines=lines
                )
            )

        full_text = "\n\n".join(full_text_list)
        avg_conf = (
            round(sum(all_confidences) / len(all_confidences), 4)
            if all_confidences
            else None
        )

        return OcrProcessResponse(
            success=True,
            document_id=document_id,
            provider="tesseract-pdf",
            execution_time_ms=0,
            total_pages=total_pages,
            full_text=full_text,
            pages=pages,
            average_confidence=avg_conf,
            metadata={"format": "pdf", "page_count": total_pages}
        )

    def _process_image(self, image_bytes: bytes, document_id: Optional[str]) -> OcrProcessResponse:
        preprocessed_img, telemetry = ImagePreprocessor.preprocess(image_bytes)
        pil_img = Image.fromarray(preprocessed_img)
        w, h = pil_img.size

        lines: List[OcrLine] = []
        full_text_parts: List[str] = []
        confidences: List[float] = []
        engine_used = "tesseract-image"

        try:
            # Attempt real Tesseract image_to_data
            data = pytesseract.image_to_data(pil_img, output_type=Output.DICT)
            
            # Group words by (block_num, par_num, line_num)
            line_groups = {}
            n_boxes = len(data["text"])

            for i in range(n_boxes):
                text = data["text"][i].strip()
                conf = float(data["conf"][i])

                if not text or conf < 0:
                    continue

                conf_norm = round(max(0.0, min(1.0, conf / 100.0)), 4)
                confidences.append(conf_norm)

                key = (data["block_num"][i], data["par_num"][i], data["line_num"][i])
                if key not in line_groups:
                    line_groups[key] = []

                bx = round(float(data["left"][i]) / max(1, w), 4)
                by = round(float(data["top"][i]) / max(1, h), 4)
                bw = round(float(data["width"][i]) / max(1, w), 4)
                bh = round(float(data["height"][i]) / max(1, h), 4)

                line_groups[key].append(
                    OcrWordToken(
                        text=text,
                        confidence=conf_norm,
                        bbox=BoundingBox(x=bx, y=by, width=bw, height=bh)
                    )
                )

            for key, words in line_groups.items():
                if not words:
                    continue
                line_text = " ".join(token.text for token in words)
                full_text_parts.append(line_text)

                min_x = min(tok.bbox.x for tok in words)
                min_y = min(tok.bbox.y for tok in words)
                max_x = max(tok.bbox.x + tok.bbox.width for tok in words)
                max_y = max(tok.bbox.y + tok.bbox.height for tok in words)
                line_conf = round(sum(tok.confidence or 1.0 for tok in words) / len(words), 4)

                lines.append(
                    OcrLine(
                        text=line_text,
                        confidence=line_conf,
                        bbox=BoundingBox(
                            x=round(min_x, 4),
                            y=round(min_y, 4),
                            width=round(max(0.01, max_x - min_x), 4),
                            height=round(max(0.01, max_y - min_y), 4)
                        ),
                        words=words
                    )
                )

        except Exception as e:
            logger.warning(f"Tesseract OCR execution failed ({e}). Falling back to RapidOCR engine.")
            try:
                from app.providers.rapidocr_provider import RapidOcrProvider
                rapid_prov = RapidOcrProvider()
                if rapid_prov.is_available():
                    return rapid_prov.process_document(image_bytes, "image/jpeg", document_id)
            except Exception as rapid_err:
                logger.error(f"RapidOCR fallback also encountered error: {rapid_err}")

            import os
            if os.getenv("ALLOW_MOCK_OCR") == "true" or settings.OCR_PROVIDER == "mock":
                logger.warning("ALLOW_MOCK_OCR is enabled. Returning explicitly labelled simulated OCR response.")
                from app.providers.mock_provider import MockOcrProvider
                return MockOcrProvider().process_document(image_bytes, "image/jpeg", document_id)

            raise RuntimeError(
                f"Tesseract OCR engine is unavailable or failed to process image: {str(e)}"
            )

        full_text = "\n".join(full_text_parts)
        avg_conf = (
            round(sum(confidences) / len(confidences), 4)
            if confidences
            else None
        )

        page = OcrPage(
            page_number=1,
            width=w,
            height=h,
            text=full_text,
            lines=lines
        )

        return OcrProcessResponse(
            success=True,
            document_id=document_id,
            provider=engine_used,
            execution_time_ms=0,
            total_pages=1,
            full_text=full_text,
            pages=[page],
            average_confidence=avg_conf,
            metadata={
                "format": "image",
                **telemetry
            }
        )
