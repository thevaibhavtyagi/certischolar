import gc
import io
import time
import logging
from typing import Optional, List, Dict, Any, Tuple
import numpy as np
import cv2
from PIL import Image, ImageOps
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


def _cluster_segments_to_lines(
    segments: List[Dict[str, Any]],
    col_gap_threshold: float = 0.08,
) -> Tuple[List[OcrLine], List[str]]:
    """
    Reconstructs natural reading-order visual lines from raw normalized OCR/PDF boxes.
    Clusters horizontally aligned boxes by Y-center overlap (preventing 1-2px vertical
    jitter from scrambling word order), sorts left-to-right within each row, splits across
    wide multi-column gaps, and preserves exact word-level BoundingBoxes.
    """
    if not segments:
        return [], []

    # Sort primarily by vertical center so visual rows assemble cleanly
    ordered = sorted(segments, key=lambda s: (s["y"] + s["height"] * 0.5, s["x"]))

    rows: List[List[Dict[str, Any]]] = []
    current_row: List[Dict[str, Any]] = []
    row_yc = 0.0
    row_h = 0.015

    for seg in ordered:
        seg_yc = seg["y"] + seg["height"] * 0.5
        seg_h = seg["height"]
        # Tall vertical stamp/watermark fragments should not bridge unrelated text rows
        is_tall_noise = seg_h > 0.10 and len(seg["text"]) <= 4

        if not current_row:
            current_row = [seg]
            row_yc = seg_yc
            row_h = min(0.04, max(0.008, seg_h))
            continue

        tol = min(0.020, max(0.008, 0.55 * min(row_h, seg_h if not is_tall_noise else row_h)))
        y_overlap = max(
            0.0,
            min(current_row[-1]["y"] + current_row[-1]["height"], seg["y"] + seg_h)
            - max(current_row[-1]["y"], seg["y"]),
        )
        min_h = max(0.001, min(current_row[-1]["height"], seg_h))

        if (not is_tall_noise and abs(seg_yc - row_yc) <= tol) or (
            not is_tall_noise and (y_overlap / min_h) >= 0.45 and abs(seg_yc - row_yc) <= 0.025
        ):
            current_row.append(seg)
            # Recompute running median/mean center cleanly ignoring outliers
            normal_heights = [s["height"] for s in current_row if s["height"] <= 0.06]
            if normal_heights:
                row_h = sum(normal_heights) / len(normal_heights)
                row_yc = sum(
                    s["y"] + s["height"] * 0.5 for s in current_row if s["height"] <= 0.06
                ) / len(normal_heights)
        else:
            rows.append(current_row)
            current_row = [seg]
            row_yc = seg_yc
            row_h = min(0.04, max(0.008, seg_h))

    if current_row:
        rows.append(current_row)

    ocr_lines: List[OcrLine] = []
    text_lines: List[str] = []

    for row in rows:
        # Sort row segments strictly left-to-right
        row_sorted = sorted(row, key=lambda s: s["x"])

        # Partition row into coherent column spans so far-apart columns don't bleed together
        groups: List[List[Dict[str, Any]]] = []
        current_group: List[Dict[str, Any]] = [row_sorted[0]]
        for seg in row_sorted[1:]:
            prev = current_group[-1]
            prev_right = prev["x"] + prev["width"]
            gap = seg["x"] - prev_right
            if gap <= col_gap_threshold:
                current_group.append(seg)
            else:
                groups.append(current_group)
                current_group = [seg]
        groups.append(current_group)

        for grp in groups:
            grp_texts = [g["text"].strip() for g in grp if g["text"].strip()]
            if not grp_texts:
                continue

            combined_text = " ".join(grp_texts)
            text_lines.append(combined_text)

            x_min = max(0.0, min(g["x"] for g in grp))
            y_min = max(0.0, min(g["y"] for g in grp))
            x_max = min(1.0, max(g["x"] + g["width"] for g in grp))
            y_max = min(1.0, max(g["y"] + g["height"] for g in grp))

            line_bbox = BoundingBox(
                x=round(x_min, 4),
                y=round(y_min, 4),
                width=round(max(0.001, x_max - x_min), 4),
                height=round(max(0.001, y_max - y_min), 4),
            )

            word_tokens: List[OcrWordToken] = []
            confs: List[float] = []
            for g in grp:
                g_conf = float(g.get("confidence", 1.0))
                confs.append(g_conf)
                raw_words = g["text"].split()
                if len(raw_words) <= 1:
                    word_tokens.append(
                        OcrWordToken(
                            text=g["text"].strip(),
                            confidence=round(g_conf, 4),
                            bbox=BoundingBox(
                                x=round(g["x"], 4),
                                y=round(g["y"], 4),
                                width=round(max(0.001, g["width"]), 4),
                                height=round(max(0.001, g["height"]), 4),
                            ),
                        )
                    )
                else:
                    total_chars = max(1, sum(len(w) for w in raw_words))
                    curr_x = g["x"]
                    for w_str in raw_words:
                        w_share = len(w_str) / total_chars
                        w_w = round(max(0.003, g["width"] * w_share), 4)
                        word_tokens.append(
                            OcrWordToken(
                                text=w_str,
                                confidence=round(g_conf, 4),
                                bbox=BoundingBox(
                                    x=round(min(1.0, curr_x), 4),
                                    y=round(g["y"], 4),
                                    width=round(min(1.0 - min(1.0, curr_x), w_w), 4),
                                    height=round(max(0.001, g["height"]), 4),
                                ),
                            )
                        )
                        curr_x += g["width"] * w_share

            avg_line_conf = round(sum(confs) / max(1, len(confs)), 4)
            ocr_lines.append(
                OcrLine(
                    text=combined_text,
                    confidence=avg_line_conf,
                    bbox=line_bbox,
                    words=word_tokens,
                )
            )

    return ocr_lines, text_lines


def _is_embedded_pdf_text_reliable(page: pymupdf.Page, words_raw: List[Any], direct_text: str) -> bool:
    """
    Detects broken/scanner-injected OCR text layers (e.g. legacy KrutiDev Devanagari mojibake
    or glued sans-space tokens) overlaying full-page raster scans, while preserving native
    digital PDFs at 1.0 confidence.
    """
    if not words_raw or len(words_raw) < 5 or not direct_text.strip():
        return False

    images = page.get_images(full=False)
    if not images:
        return True

    # Measure max image coverage on page
    page_area = max(1.0, float(page.rect.width * page.rect.height))
    max_img_ratio = 0.0
    try:
        for img_info in images:
            for rect in page.get_image_rects(img_info[0]):
                ratio = (rect.width * rect.height) / page_area
                if ratio > max_img_ratio:
                    max_img_ratio = ratio
    except Exception:
        max_img_ratio = 0.0

    # Digital PDFs with small embedded logos/stamps (< 55% coverage) are reliable
    if max_img_ratio < 0.55:
        return True

    # Scanned-page PDF with embedded text layer: inspect for mojibake or glued uppercase artifacts
    tokens = [str(w[4]).strip() for w in words_raw if str(w[4]).strip()]
    if not tokens:
        return False

    garble_count = 0
    glued_alpha_count = 0
    for tok in tokens:
        # Mojibake symbols inside alphabetic tokens (e.g. 'tfArTE', 'êâufrs', 'Treftfr=gRrE')
        has_latin_ext = any(0x00C0 <= ord(c) <= 0x024F for c in tok)
        has_weird_mix = any(c in "=|~^" for c in tok) and any(c.isalpha() for c in tok)
        if has_latin_ext or has_weird_mix:
            garble_count += 1
        # Scanner OCR spans lacking word spaces (e.g. 'BOARDOF', 'VAIBHAVTYAGI', 'STATEMENTCUM')
        alpha_only = "".join(c for c in tok if c.isalpha())
        if len(alpha_only) >= 12 and alpha_only.isupper() and alpha_only not in {
            "EXAMINATION",
            "CERTIFICATE",
            "MATHEMATICS",
            "INFORMATION",
            "SCHOLASTICALLY",
            "RECOGNITION",
            "QUALIFICATION",
            "ACHIEVEMENTS",
            "SCHOLARSHIPS",
            "ENGINEERING",
            "TECHNOLOGY",
            "DISTRIBUTION",
            "PROVISIONAL",
        }:
            glued_alpha_count += 1

    if garble_count >= 2 or glued_alpha_count >= 2:
        logger.info(
            f"Detected unreliable scanner text layer over full-page image "
            f"(img_ratio={max_img_ratio:.2f}, garble={garble_count}, glued={glued_alpha_count}). "
            f"Switching to RapidOCR visual inference."
        )
        return False

    return True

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
            self._engine = RapidOCR(
                use_cls=False,
                intra_op_num_threads=1,
                inter_op_num_threads=1,
                max_side_len=1600,
                rec_batch_num=2,
            )
            self._initialized = True
            logger.info("RapidOCR ONNX engine initialized successfully (single-thread low-memory mode)")
        except Exception as e:
            logger.error(f"Failed to initialize RapidOCR engine: {e}")
            self._engine = None
            self._initialized = False

    @staticmethod
    def _cap_image_dimensions(img: np.ndarray, max_side: int = 1600) -> np.ndarray:
        """Downscales oversized images in-place-safe manner to prevent OOM on 512 MB containers."""
        h, w = img.shape[:2]
        longest = max(h, w)
        if longest <= max_side:
            return img
        scale = max_side / float(longest)
        new_w = max(1, int(round(w * scale)))
        new_h = max(1, int(round(h * scale)))
        return cv2.resize(img, (new_w, new_h), interpolation=cv2.INTER_AREA)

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

    def _rapidocr_boxes_to_segments(
        self, result: Optional[List[Any]], width: int, height: int
    ) -> Tuple[List[Dict[str, Any]], List[float]]:
        """Converts raw RapidOCR quad detections into normalized [0..1] box segments."""
        segments: List[Dict[str, Any]] = []
        confs: List[float] = []
        if not result:
            return segments, confs

        w = max(1, width)
        h = max(1, height)
        for item in result:
            box_pts, text_raw, score = item
            text_clean = str(text_raw).strip()
            if not text_clean:
                continue

            conf_norm = round(max(0.0, min(1.0, float(score))), 4)
            confs.append(conf_norm)

            x_min = max(0.0, min(p[0] for p in box_pts))
            x_max = min(float(w), max(p[0] for p in box_pts))
            y_min = max(0.0, min(p[1] for p in box_pts))
            y_max = min(float(h), max(p[1] for p in box_pts))

            segments.append({
                "text": text_clean,
                "confidence": conf_norm,
                "x": max(0.0, min(1.0, x_min / w)),
                "y": max(0.0, min(1.0, y_min / h)),
                "width": max(0.001, min(1.0, (x_max - x_min) / w)),
                "height": max(0.001, min(1.0, (y_max - y_min) / h)),
            })

        return segments, confs

    def _process_image(self, image_bytes: bytes, document_id: Optional[str]) -> OcrProcessResponse:
        """Processes raw image bytes with EXIF orientation normalization using RapidOCR ONNX."""
        try:
            with Image.open(io.BytesIO(image_bytes)) as raw_pil:
                pil_img = ImageOps.exif_transpose(raw_pil).convert("RGB")
                img = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
                pil_img.close()
        except Exception:
            nparr = np.frombuffer(image_bytes, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            del nparr

        if img is None:
            raise ValueError("Unable to decode image payload for OCR processing")

        img = self._cap_image_dimensions(img)
        h, w = img.shape[:2]

        try:
            result, _elapse_list = self._engine(img)
        finally:
            del img
            gc.collect()
        segments, confidences = self._rapidocr_boxes_to_segments(result, w, h)
        lines, full_text_parts = _cluster_segments_to_lines(segments)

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
        1. Validates native digital text quality; uses PyMuPDF word boxes with baseline clustering
           when genuine digital text is present.
        2. Falls back to high-DPI rasterization + RapidOCR visual inference for scanned PDFs or
           scans with broken embedded OCR layers.
        """
        doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
        try:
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
                words_raw = page.get_text("words")

                if _is_embedded_pdf_text_reliable(page, words_raw, direct_text):
                    segments: List[Dict[str, Any]] = []
                    pw = max(1, page_w)
                    ph = max(1, page_h)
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

                    page_lines, page_text_lines = _cluster_segments_to_lines(segments)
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
                    logger.info(f"Page {page_num} routed to RapidOCR raster inference (150 DPI).")
                    pix = page.get_pixmap(dpi=150)
                    img_arr = np.frombuffer(pix.samples, dtype=np.uint8).reshape((pix.height, pix.width, pix.n))

                    if pix.n == 4:
                        img_arr = cv2.cvtColor(img_arr, cv2.COLOR_RGBA2BGR)
                    elif pix.n == 3:
                        img_arr = cv2.cvtColor(img_arr, cv2.COLOR_RGB2BGR)
                    else:
                        img_arr = img_arr.copy()

                    del pix
                    img_arr = self._cap_image_dimensions(img_arr)
                    rh, rw = img_arr.shape[:2]
                    result = None
                    try:
                        result, _ = self._engine(img_arr)
                    finally:
                        del img_arr
                        gc.collect()
                    segments, page_confs = self._rapidocr_boxes_to_segments(result, rw, rh)
                    del result
                    all_confidences.extend(page_confs)

                    scanned_lines, scanned_text_parts = _cluster_segments_to_lines(segments)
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
