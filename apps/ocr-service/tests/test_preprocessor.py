import io
import numpy as np
import cv2
from PIL import Image, ImageDraw
from app.services.image_preprocessor import ImagePreprocessor

def create_sample_image(text: str = "SAMPLE CERTIFICATE", angle: float = 0.0) -> bytes:
    img = Image.new("RGB", (400, 200), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((50, 80), text, fill=(0, 0, 0))
    if angle != 0.0:
        img = img.rotate(angle, fillcolor=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()

def test_image_preprocessor_pipeline():
    img_bytes = create_sample_image()
    processed, telemetry = ImagePreprocessor.preprocess(img_bytes)

    assert processed is not None
    assert len(processed.shape) == 2  # Grayscale / binarized
    assert telemetry["preprocessed"] is True
    assert telemetry["original_width"] == 400
    assert telemetry["original_height"] == 200
    assert "skew_angle_deg" in telemetry

def test_image_preprocessor_deskew():
    img_bytes = create_sample_image(angle=5.0)
    processed, telemetry = ImagePreprocessor.preprocess(img_bytes)

    assert processed is not None
    assert telemetry["original_width"] == 400
