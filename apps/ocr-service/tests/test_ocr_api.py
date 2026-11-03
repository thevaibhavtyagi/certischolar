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
