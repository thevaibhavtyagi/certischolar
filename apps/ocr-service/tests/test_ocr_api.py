import io
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw
import pypdf
from app.main import app

client = TestClient(app)

def create_test_pdf_bytes(text_lines=None) -> bytes:
    if text_lines is None:
        text_lines = [
            "STATE BOARD OF SECONDARY EDUCATION",
            "NAME: ALOK KUMAR",
            "ROLL NO: 2024-CSE-1092",
            "MATHEMATICS: 95",
            "PHYSICS: 91",
            "CHEMISTRY: 88",
            "TOTAL: 274/300",
            "PERCENTAGE: 91.33%"
        ]

    # Create a simple PDF stream using pypdf writer
    writer = pypdf.PdfWriter()
    page = writer.add_blank_page(width=612, height=792)
    
    # We can inject textual stream or use image converted to PDF
    # In pypdf, we can attach text or build a standard PDF text object
    buf = io.BytesIO()
    
    # Alternatively, create an image and save as PDF via Pillow
    img = Image.new("RGB", (612, 792), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    y = 50
    for line in text_lines:
        draw.text((50, y), line, fill=(0, 0, 0))
        y += 40
        
    img.save(buf, format="PDF")
    return buf.getvalue()

def create_test_image_bytes() -> bytes:
    img = Image.new("RGB", (500, 300), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((50, 50), "GOVERNMENT INCOME CERTIFICATE", fill=(0, 0, 0))
    draw.text((50, 100), "ANNUAL INCOME: INR 1,50,000", fill=(0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()

def test_ocr_process_pdf_document():
    pdf_bytes = create_test_pdf_bytes()
    response = client.post(
        "/api/v1/ocr/process",
        files={"file": ("marksheet.pdf", pdf_bytes, "application/pdf")},
        data={"document_id": "doc_test_123"}
    )

    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["document_id"] == "doc_test_123"
    assert data["total_pages"] >= 1
    assert "pages" in data
    assert len(data["pages"]) >= 1

def test_ocr_process_image_document():
    img_bytes = create_test_image_bytes()
    response = client.post(
        "/api/v1/ocr/process",
        files={"file": ("income.jpg", img_bytes, "image/jpeg")},
        data={"document_id": "doc_test_img"}
    )

    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["document_id"] == "doc_test_img"
    assert data["total_pages"] == 1
    assert len(data["pages"]) == 1
    assert "lines" in data["pages"][0]

def test_ocr_cloud_fallback_behavior():
    img_bytes = create_test_image_bytes()
    response = client.post(
        "/api/v1/ocr/process",
        files={"file": ("cert.jpg", img_bytes, "image/jpeg")},
        data={"document_id": "doc_cloud_test", "provider": "cloud"}
    )

    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    # Verifies graceful fallback when AWS credentials are absent
    assert "fallback" in data["provider"].lower() or data["provider"] == "aws-textract"

def test_ocr_explicit_mock_provider():
    img_bytes = create_test_image_bytes()
    response = client.post(
        "/api/v1/ocr/process",
        files={"file": ("test.jpg", img_bytes, "image/jpeg")},
        data={"document_id": "doc_mock_test", "provider": "mock"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["provider"] == "mock-simulated-ocr"
    assert data["metadata"].get("simulated") is True

def test_ocr_empty_file_rejected():
    response = client.post(
        "/api/v1/ocr/process",
        files={"file": ("empty.pdf", b"", "application/pdf")}
    )
    assert response.status_code == 400

def test_ocr_scanned_image_only_pdf():
    # PDF containing only rasterized image without text streams
    img = Image.new("RGB", (600, 400), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((40, 40), "SCANNED MARKSHEET RECORD", fill=(0, 0, 0))
    draw.text((40, 90), "STUDENT ROLL: 1125", fill=(0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="PDF")
    scanned_pdf_bytes = buf.getvalue()

    response = client.post(
        "/api/v1/ocr/process",
        files={"file": ("scanned_doc.pdf", scanned_pdf_bytes, "application/pdf")},
        data={"document_id": "doc_scanned_pdf"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["total_pages"] == 1
    assert len(data["pages"]) == 1
    # Verify text was extracted from the rasterized image
    assert "SCANNED" in data["full_text"] or "MARKSHEET" in data["full_text"] or "1125" in data["full_text"]

def test_ocr_dark_background_image():
    # Inverted contrast image (white text on dark navy background like SRCMST report card)
    img = Image.new("RGB", (600, 400), color=(20, 50, 100))
    draw = ImageDraw.Draw(img)
    draw.text((50, 50), "FINAL EXAM RESULT", fill=(255, 255, 255))
    draw.text((50, 100), "PERCENTAGE 80.00%", fill=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    dark_img_bytes = buf.getvalue()

    response = client.post(
        "/api/v1/ocr/process",
        files={"file": ("dark_card.jpg", dark_img_bytes, "image/jpeg")},
        data={"document_id": "doc_dark_card"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["total_pages"] == 1
    assert "FINAL" in data["full_text"] or "RESULT" in data["full_text"] or "80" in data["full_text"]


def test_ocr_clusters_jittered_horizontal_tokens_in_reading_order():
    # Verifies _cluster_segments_to_lines repairs 1-2px Y-jitter so left-to-right order is preserved
    from app.providers.rapidocr_provider import _cluster_segments_to_lines

    segments = [
        {"text": "ROHAN VERMA", "confidence": 0.99, "x": 0.275, "y": 0.3022, "width": 0.14, "height": 0.015},
        {"text": "This is to certify that", "confidence": 0.98, "x": 0.074, "y": 0.3020, "width": 0.18, "height": 0.014},
        {"text": "25609137", "confidence": 0.99, "x": 0.160, "y": 0.3368, "width": 0.07, "height": 0.012},
        {"text": "Roll No.", "confidence": 0.96, "x": 0.084, "y": 0.3388, "width": 0.055, "height": 0.012},
    ]

    lines, text_lines = _cluster_segments_to_lines(segments)
    assert len(text_lines) == 2
    assert text_lines[0] == "This is to certify that ROHAN VERMA"
    assert text_lines[1] == "Roll No. 25609137"
    assert len(lines[0].words) >= 6
    assert lines[1].words[-1].text == "25609137"
    assert abs(lines[1].words[-1].bbox.x - 0.160) < 0.005


def test_ocr_exif_rotated_image_orientation_normalized():
    # Create portrait-oriented visual image stored sideways with EXIF Orientation=6 (90 deg CW needed)
    img = Image.new("RGB", (300, 600), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((30, 40), "INCOME CERTIFICATE", fill=(0, 0, 0))
    draw.text((30, 90), "Certificate No: 10/2025", fill=(0, 0, 0))
    # Rotate counter-clockwise 90 deg and stamp EXIF tag Orientation=6
    rotated = img.rotate(90, expand=True)
    exif = Image.Exif()
    exif[274] = 6
    buf = io.BytesIO()
    rotated.save(buf, format="JPEG", exif=exif)
    exif_bytes = buf.getvalue()

    res_ocr = client.post(
        "/api/v1/ocr/process",
        files={"file": ("rotated_cert.jpg", exif_bytes, "image/jpeg")},
        data={"document_id": "doc_exif_test"}
    )
    assert res_ocr.status_code == 200
    ocr_data = res_ocr.json()
    assert ocr_data["pages"][0]["width"] == 300
    assert ocr_data["pages"][0]["height"] == 600

    res_prev = client.post(
        "/api/v1/ocr/render-preview",
        files={"file": ("rotated_cert.jpg", exif_bytes, "image/jpeg")},
        data={"page_number": "1"}
    )
    assert res_prev.status_code == 200
    prev_img = Image.open(io.BytesIO(res_prev.content))
    assert prev_img.size == (300, 600)


def test_ocr_multipage_pdf_preserves_all_pages():
    # Ensures _process_pdf iterates over EVERY page rather than only the final page
    import pymupdf

    doc = pymupdf.open()
    p1 = doc.new_page(width=612, height=792)
    p1.insert_text((72, 100), "SEMESTER I ACADEMIC TRANSCRIPT", fontsize=16)
    p1.insert_text((72, 140), "Registration No: 12219044", fontsize=12)

    p2 = doc.new_page(width=612, height=792)
    p2.insert_text((72, 100), "SEMESTER II SUMMARY CGPA 8.95", fontsize=16)
    p2.insert_text((72, 140), "Equivalent Percentage: 89.50%", fontsize=12)

    pdf_bytes = doc.tobytes()
    doc.close()

    res = client.post(
        "/api/v1/ocr/process",
        files={"file": ("multipage_transcript.pdf", pdf_bytes, "application/pdf")},
        data={"document_id": "doc_multi_pdf", "provider": "rapidocr"}
    )
    assert res.status_code == 200
    data = res.json()
    assert data["provider"] == "rapidocr-pdf"
    assert data["total_pages"] == 2
    assert len(data["pages"]) == 2
    assert "SEMESTER I" in data["pages"][0]["text"]
    assert "SEMESTER II" in data["pages"][1]["text"]
    assert "12219044" in data["full_text"]
    assert "89.50%" in data["full_text"]
