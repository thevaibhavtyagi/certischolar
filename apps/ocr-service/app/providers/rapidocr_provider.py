import io
import time
import math
import logging
from typing import Optional, List, Dict, Any, Tuple
import numpy as np
import cv2
from PIL import Image
import pymupdf
from rapidocr_onnxruntime import RapidOCR

from app.config import settings
from app.providers.base_provider import BaseOcrProvider
from app.schemas.ocr_schema import (
    BoundingBox,
    OcrWordToken,
    OcrLine,
    OcrPage,
    OcrProcessResponse,
)

logger = logging.getLogger("certischolar.ocr.rapidocr")

class RapidOcrProvider(BaseOcrProvider):
    """
    High-accuracy, self-contained local OCR engine powered by RapidOCR (ONNX Runtime).
    Key advantages:
    - Pure Python + ONNX, zero external OS binary dependencies (no Tesseract install needed).
    - Deep-learning based text detection (DBNet) and recognition (SVTR) handles complex backgrounds,
      low contrast, inverted/colored marksheets (e.g. blue report cards), and tilted text.
    - Full support for image files (JPEG, PNG, WEBP, BMP, TIFF) and multi-page PDFs
      (both digital searchable PDFs and raster/scanned PDFs).
    """

    def __init__(self):
        try:
            self._engine = RapidOCR()
            self._initialized = True
            logger.info("RapidOCR ONNX engine initialized successfully")
        except Exception as e:
            logger.error(f"Failed to initialize RapidOCR engine: {e}")
            self._engine = None
            self._initialized = False

    @property
    def provider_name(self) -> str:
        return "rapidocr"

    def is_available(self) -> bool:
        return self._initialized and self._engine is not None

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

    def _process_image(self, image_bytes: bytes, document_id: Optional[str]) -> OcrProcessResponse:
        """Processes raw image bytes using RapidOCR ONNX model."""
        # 1. Decode image into OpenCV BGR numpy array
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            # Fallback using PIL
            pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
            img = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)

        h, w = img.shape[:2]

        # 2. Run RapidOCR inference
        result, elapse_list = self._engine(img)

        lines: List[OcrLine] = []
        full_text_parts: List[str] = []
        confidences: List[float] = []

        if result:
            # Sort detected boxes top-to-bottom, then left-to-right
            # Box structure: [ [ [x0, y0], [x1, y1], [x2, y2], [x3, y3] ], text, score ]
            sorted_boxes = sorted(result, key=lambda item: (min(p[1] for p in item[0]), min(p[0] for p in item[0])))

            for item in sorted_boxes:
                box_pts, text_raw, score = item
                text_clean = str(text_raw).strip()
                if not text_clean:
                    continue

                conf_norm = round(max(0.0, min(1.0, float(score))), 4)
                confidences.append(conf_norm)
                full_text_parts.append(text_clean)

                x_min = max(0.0, min(p[0] for p in box_pts))
                x_max = min(float(w), max(p[0] for p in box_pts))
                y_min = max(0.0, min(p[1] for p in box_pts))
                y_max = min(float(h), max(p[1] for p in box_pts))

                norm_x = round(max(0.0, min(1.0, x_min / max(1, w))), 4)
                norm_y = round(max(0.0, min(1.0, y_min / max(1, h))), 4)
                norm_w = round(max(0.001, min(1.0, (x_max - x_min) / max(1, w))), 4)
                norm_h = round(max(0.001, min(1.0, (y_max - y_min) / max(1, h))), 4)

                line_bbox = BoundingBox(x=norm_x, y=norm_y, width=norm_w, height=norm_h)

                # Segment words inside line for spatial word token queries
                words_list = text_clean.split()
                line_words: List[OcrWordToken] = []

                if len(words_list) <= 1:
                    line_words.append(
                        OcrWordToken(text=text_clean, confidence=conf_norm, bbox=line_bbox)
                    )
                else:
                    total_chars = max(1, sum(len(w) for w in words_list))
                    curr_x = norm_x
                    for word_idx, w_str in enumerate(words_list):
                        w_share = len(w_str) / total_chars
                        w_width = round(max(0.005, norm_w * w_share), 4)
                        line_words.append(
                            OcrWordToken(
                                text=w_str,
                                confidence=conf_norm,
                                bbox=BoundingBox(
                                    x=round(curr_x, 4),
                                    y=norm_y,
                                    width=w_width,
                                    height=norm_h,
                                )
                            )
                        )
                        curr_x += w_width

                lines.append(
                    OcrLine(
                        text=text_clean,
                        confidence=conf_norm,
                        bbox=line_bbox,
                        words=line_words
                    )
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
            provider="rapidocr-image",
            execution_time_ms=0,
            total_pages=1,
            full_text=full_text,
            pages=[page],
            average_confidence=avg_conf,
            metadata={
                "format": "image",
                "width": w,
                "height": h,
                "detected_boxes": len(lines),
            }
        )

    def _process_pdf(self, pdf_bytes: bytes, document_id: Optional[str]) -> OcrProcessResponse:
        """
        Processes PDF documents:
        1. Checks for native digital text stream with high-fidelity word coordinates.
        2. If scanned or lacking text, rasterizes pages to high-resolution pixmaps and runs RapidOCR.
        """
        doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
        total_pages = len(doc)
        pages: List[OcrPage] = []
        full_text_list: List[str] = []
        all_confidences: List[float] = []

        for p_idx in range(total_pages):
            page_num = p_idx + 1
            page = doc[p_idx]
            page_w = int(page.rect.width) if page.rect.width > 0 else 612
            page_h = int(page.rect.height) if page.rect.height > 0 else 792

            direct_text = page.get_text() or ""
            words_raw = page.get_text("words")  # List of (x0, y0, x1, y1, word, block_no, line_no, word_no)

            # Check if page has sufficient native digital text
            if words_raw and len(words_raw) >= 5 and direct_text.strip():
                # Group words into lines using (block_no, line_no)
                line_dict: Dict[Tuple[int, int], List[Any]] = {}
                for w_item in words_raw:
                    x0, y0, x1, y1, w_str, b_no, l_no, _ = w_item
                    key = (b_no, l_no)
                    if key not in line_dict:
                        line_dict[key] = []
                    line_dict[key].append(w_item)

                page_lines: List[OcrLine] = []
                page_text_lines: List[str] = []

                # Sort lines top-to-bottom
                sorted_keys = sorted(
                    line_dict.keys(),
                    key=lambda k: min(item[1] for item in line_dict[k])
                )

                for key in sorted_keys:
                    raw_line_words = sorted(line_dict[key], key=lambda item: item[0])
                    line_str = " ".join(item[4] for item in raw_line_words).strip()
                    if not line_str:
                        continue

                    page_text_lines.append(line_str)

                    min_x = min(item[0] for item in raw_line_words)
                    max_x = max(item[2] for item in raw_line_words)
                    min_y = min(item[1] for item in raw_line_words)
                    max_y = max(item[3] for item in raw_line_words)

                    norm_lx = round(max(0.0, min(1.0, min_x / max(1, page_w))), 4)
                    norm_ly = round(max(0.0, min(1.0, min_y / max(1, page_h))), 4)
                    norm_lw = round(max(0.001, min(1.0, (max_x - min_x) / max(1, page_w))), 4)
                    norm_lh = round(max(0.001, min(1.0, (max_y - min_y) / max(1, page_h))), 4)

                    word_tokens: List[OcrWordToken] = []
                    for item in raw_line_words:
                        wx0, wy0, wx1, wy1, wstr, _, _, _ = item
                        word_tokens.append(
                            OcrWordToken(
                                text=wstr,
                                confidence=1.0,
                                bbox=BoundingBox(
                                    x=round(max(0.0, min(1.0, wx0 / max(1, page_w))), 4),
                                    y=round(max(0.0, min(1.0, wy0 / max(1, page_h))), 4),
                                    width=round(max(0.001, min(1.0, (wx1 - wx0) / max(1, page_w))), 4),
                                    height=round(max(0.001, min(1.0, (wy1 - wy0) / max(1, page_h))), 4),
                                )
                            )
                        )
                        all_confidences.append(1.0)

                    page_lines.append(
                        OcrLine(
                            text=line_str,
                            confidence=1.0,
                            bbox=BoundingBox(
                                x=norm_lx,
                                y=norm_ly,
                                width=norm_lw,
                                height=norm_lh
                            ),
                            words=word_tokens
                        )
                    )

                page_full_text = "\n".join(page_text_lines)
                full_text_list.append(page_full_text)
                pages.append(
                    OcrPage(
                        page_number=page_num,
                        width=page_w,
                        height=page_h,
                        text=page_full_text,
                        lines=page_lines
                    )
                )

            else:
                # Scanned or image-based PDF page: rasterize to high-DPI image and run RapidOCR
                logger.info(f"Page {page_num} lacks text layer. Rasterizing for RapidOCR inference.")
                pix = page.get_pixmap(dpi=200)
                img_arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape((pix.height, pix.width, pix.n))

                if pix.n == 4:
                    img_arr = cv2.cvtColor(img_arr, cv2.COLOR_RGBA2BGR)
                elif pix.n == 3:
                    img_arr = cv2.cvtColor(img_arr, cv2.COLOR_RGB2BGR)

                rw, rh = pix.width, pix.height
                result, _ = self._engine(img_arr)

                scanned_lines: List[OcrLine] = []
                scanned_text_parts: List[str] = []

                if result:
                    sorted_boxes = sorted(
                        result,
                        key=lambda item: (min(p[1] for p in item[0]), min(p[0] for p in item[0]))
                    )

                    for item in sorted_boxes:
                        box_pts, text_raw, score = item
                        text_clean = str(text_raw).strip()
                        if not text_clean:
                            continue

                        conf_norm = round(max(0.0, min(1.0, float(score))), 4)
                        all_confidences.append(conf_norm)
                        scanned_text_parts.append(text_clean)

                        x_min = max(0.0, min(p[0] for p in box_pts))
                        x_max = min(float(rw), max(p[0] for p in box_pts))
                        y_min = max(0.0, min(p[1] for p in box_pts))
                        y_max = min(float(rh), max(p[1] for p in box_pts))

                        norm_x = round(max(0.0, min(1.0, x_min / max(1, rw))), 4)
                        norm_y = round(max(0.0, min(1.0, y_min / max(1, rh))), 4)
                        norm_w = round(max(0.001, min(1.0, (x_max - x_min) / max(1, rw))), 4)
                        norm_h = round(max(0.001, min(1.0, (y_max - y_min) / max(1, rh))), 4)

                        line_bbox = BoundingBox(x=norm_x, y=norm_y, width=norm_w, height=norm_h)

                        words_list = text_clean.split()
                        line_words: List[OcrWordToken] = []

                        if len(words_list) <= 1:
                            line_words.append(
                                OcrWordToken(text=text_clean, confidence=conf_norm, bbox=line_bbox)
                            )
                        else:
                            total_chars = max(1, sum(len(w) for w in words_list))
                            curr_x = norm_x
                            for word_idx, w_str in enumerate(words_list):
                                w_share = len(w_str) / total_chars
                                w_width = round(max(0.005, norm_w * w_share), 4)
                                line_words.append(
                                    OcrWordToken(
                                        text=w_str,
                                        confidence=conf_norm,
                                        bbox=BoundingBox(
                                            x=round(curr_x, 4),
                                            y=norm_y,
                                            width=w_width,
                                            height=norm_h,
                                        )
                                    )
                                )
                                curr_x += w_width

                        scanned_lines.append(
                            OcrLine(
                                text=text_clean,
                                confidence=conf_norm,
                                bbox=line_bbox,
                                words=line_words
                            )
                        )

                page_full_text = "\n".join(scanned_text_parts)
                full_text_list.append(page_full_text)
                pages.append(
                    OcrPage(
                        page_number=page_num,
                        width=page_w,
                        height=page_h,
                        text=page_full_text,
                        lines=scanned_lines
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
            provider="rapidocr-pdf",
            execution_time_ms=0,
            total_pages=total_pages,
            full_text=full_text,
            pages=pages,
            average_confidence=avg_conf,
            metadata={
                "format": "pdf",
                "page_count": total_pages,
            }
        )
