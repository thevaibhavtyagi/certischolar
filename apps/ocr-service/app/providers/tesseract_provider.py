import gc
import io
import time
import logging
from typing import Optional, List, Dict, Any
import numpy as np
import cv2
from PIL import Image, ImageOps
import pytesseract
from pytesseract import Output
import pymupdf

from app.config import settings
from app.providers.base_provider import BaseOcrProvider
from app.providers.rapidocr_provider import (
    _cluster_segments_to_lines,
    _is_embedded_pdf_text_reliable,
)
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

    def _ocr_bgr_array(self, img_bgr: np.ndarray, page_w: int, page_h: int) -> tuple[List[OcrLine], str, List[float]]:
        """Lightweight grayscale Tesseract OCR returning real pixel-normalized word boxes."""
        h, w = img_bgr.shape[:2]
        longest = max(h, w)
        if longest > 1600:
            scale = 1600 / float(longest)
            img_bgr = cv2.resize(
                img_bgr,
                (max(1, int(round(w * scale))), max(1, int(round(h * scale)))),
                interpolation=cv2.INTER_AREA,
            )
            h, w = img_bgr.shape[:2]

        gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY) if len(img_bgr.shape) == 3 else img_bgr
        pil_img = Image.fromarray(gray)
        data = pytesseract.image_to_data(pil_img, output_type=Output.DICT)
        pil_img.close()

        segments: List[Dict[str, Any]] = []
        confs: List[float] = []
        n_boxes = len(data["text"])
        for i in range(n_boxes):
            text = str(data["text"][i]).strip()
            conf = float(data["conf"][i])
            if not text or conf < 0:
                continue
            conf_norm = round(max(0.0, min(1.0, conf / 100.0)), 4)
            confs.append(conf_norm)
            segments.append({
                "text": text,
                "confidence": conf_norm,
                "x": max(0.0, min(1.0, float(data["left"][i]) / max(1, w))),
                "y": max(0.0, min(1.0, float(data["top"][i]) / max(1, h))),
                "width": max(0.001, min(1.0, float(data["width"][i]) / max(1, w))),
                "height": max(0.001, min(1.0, float(data["height"][i]) / max(1, h))),
            })

        lines, text_parts = _cluster_segments_to_lines(segments)
        return lines, "\n".join(text_parts), confs

    def _process_pdf(self, pdf_bytes: bytes, document_id: Optional[str]) -> OcrProcessResponse:
        """
        Extracts accurate word-level spatial boxes via PyMuPDF for native digital PDFs,
        and real rasterized OCR coordinates for scanned/unreliable-layer PDFs.
        """
        doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
        try:
            total_pages = len(doc)
            pages: List[OcrPage] = []
            full_text_list: List[str] = []
            all_confidences: List[float] = []

            for p_idx in range(total_pages):
                idx = p_idx + 1
                page = doc[p_idx]
                width = int(page.rect.width) if page.rect.width > 0 else 612
                height = int(page.rect.height) if page.rect.height > 0 else 792

                direct_text = page.get_text() or ""
                words_raw = page.get_text("words")

                if _is_embedded_pdf_text_reliable(page, words_raw, direct_text):
                    pw = max(1, width)
                    ph = max(1, height)
                    segments: List[Dict[str, Any]] = []
                    for w_item in words_raw:
                        wx0, wy0, wx1, wy1, wstr, _, _, _ = w_item
                        w_clean = str(wstr).strip()
                        if not w_clean:
                            continue
                        all_confidences.append(1.0)
                        segments.append({
                            "text": w_clean,
                            "confidence": 1.0,
                            "x": max(0.0, min(1.0, wx0 / pw)),
                            "y": max(0.0, min(1.0, wy0 / ph)),
                            "width": max(0.001, min(1.0, (wx1 - wx0) / pw)),
                            "height": max(0.001, min(1.0, (wy1 - wy0) / ph)),
                        })
                    lines, text_parts = _cluster_segments_to_lines(segments)
                    page_text = "\n".join(text_parts)
                else:
                    pix = page.get_pixmap(dpi=150)
                    img_arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape((pix.height, pix.width, pix.n))
                    if pix.n == 4:
                        img_arr = cv2.cvtColor(img_arr, cv2.COLOR_RGBA2BGR)
                    elif pix.n == 3:
                        img_arr = cv2.cvtColor(img_arr, cv2.COLOR_RGB2BGR)
                    else:
                        img_arr = img_arr.copy()
                    del pix
                    try:
                        lines, page_text, page_confs = self._ocr_bgr_array(img_arr, width, height)
                        all_confidences.extend(page_confs)
                    except Exception as e:
                        logger.warning(f"Failed Tesseract raster OCR on page {idx}: {e}")
                        lines, page_text = [], ""
                    finally:
                        del img_arr
                        gc.collect()

                full_text_list.append(page_text)
                pages.append(
                    OcrPage(
                        page_number=idx,
                        width=width,
                        height=height,
                        text=page_text,
                        lines=lines,
                    )
                )
        finally:
            doc.close()
            gc.collect()

        full_text = "\n\n".join(full_text_list)
        avg_conf = (
            round(sum(all_confidences) / len(all_confidences), 4)
            if all_confidences
            else None
        )

        return OcrProcessResponse(
            success=True,
            document_id=document_id,
            provider="tesseract-pdf-spatial",
            execution_time_ms=0,
            total_pages=total_pages,
            full_text=full_text,
            pages=pages,
            average_confidence=avg_conf,
            metadata={"format": "pdf", "page_count": total_pages}
        )

    def _process_image(self, image_bytes: bytes, document_id: Optional[str]) -> OcrProcessResponse:
        try:
            with Image.open(io.BytesIO(image_bytes)) as raw_pil:
                exif_img = ImageOps.exif_transpose(raw_pil).convert("RGB")
                img_bgr = cv2.cvtColor(np.array(exif_img), cv2.COLOR_RGB2BGR)
                exif_img.close()
        except Exception:
            nparr = np.frombuffer(image_bytes, np.uint8)
            img_bgr = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            del nparr

        if img_bgr is None:
            raise ValueError("Unable to decode image payload for OCR processing")

        h, w = img_bgr.shape[:2]
        telemetry = {"original_width": w, "original_height": h}

        try:
            lines, full_text, confidences = self._ocr_bgr_array(img_bgr, w, h)
            del img_bgr
            gc.collect()
        except Exception as e:
            del img_bgr
            gc.collect()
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
            provider="tesseract-image",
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
