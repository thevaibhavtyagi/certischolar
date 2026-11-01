import io
import math
from typing import Tuple, Dict, Any
import numpy as np
import cv2
from PIL import Image

class ImagePreprocessor:
    """
    Image preprocessing pipeline using OpenCV for OCR optimization:
    1. Grayscale conversion
    2. Orientation / deskew correction via minAreaRect
    3. Noise reduction and adaptive thresholding (Otsu's binarization)
    """

    @staticmethod
    def load_image(image_bytes: bytes) -> np.ndarray:
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            # Fallback using PIL
            pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
            img = np.array(pil_img)[:, :, ::-1]  # RGB to BGR
        return img

    @staticmethod
    def to_grayscale(image: np.ndarray) -> np.ndarray:
        if len(image.shape) == 2:
            return image
        return cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)

    @staticmethod
    def calculate_skew_angle(gray_image: np.ndarray) -> float:
        # Invert colors (text should be white for contours)
        blur = cv2.GaussianBlur(gray_image, (5, 5), 0)
        thresh = cv2.threshold(blur, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)[1]

        # Find non-zero pixel coordinates
        coords = np.column_stack(np.where(thresh > 0))
        if len(coords) < 100:
            return 0.0

        angle = cv2.minAreaRect(coords)[-1]
        
        # Adjust angle to standard range (-45 to 45 degrees)
        if angle < -45:
            angle = -(90 + angle)
        elif angle > 45:
            angle = 90 - angle

        # Ignore tiny insignificant skews
        if abs(angle) < 0.5:
            return 0.0
            
        return angle

    @staticmethod
    def rotate_image(image: np.ndarray, angle: float) -> np.ndarray:
        if abs(angle) < 0.1:
            return image
            
        h, w = image.shape[:2]
        center = (w // 2, h // 2)
        m = cv2.getRotationMatrix2D(center, angle, 1.0)
        rotated = cv2.warpAffine(
            image, m, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE
        )
        return rotated

    @staticmethod
    def denoise_and_threshold(gray_image: np.ndarray) -> np.ndarray:
        # Bilateral filter preserves edges while smoothing noise
        denoised = cv2.bilateralFilter(gray_image, 9, 75, 75)
        # Adaptive Otsu's thresholding
        _, thresh = cv2.threshold(denoised, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        return thresh

    @classmethod
    def preprocess(cls, image_bytes: bytes) -> Tuple[np.ndarray, Dict[str, Any]]:
        """
        Runs the full preprocessing pipeline on raw image bytes.
        Returns:
            processed_image: np.ndarray (binary thresholded image)
            telemetry: dict with skew_angle, original_dimensions, etc.
        """
        img = cls.load_image(image_bytes)
        h, w = img.shape[:2]
        
        gray = cls.to_grayscale(img)
        skew_angle = cls.calculate_skew_angle(gray)
        
        if abs(skew_angle) > 0.0:
            rotated = cls.rotate_image(gray, skew_angle)
        else:
            rotated = gray
            
        binarized = cls.denoise_and_threshold(rotated)
        
        telemetry = {
            "original_width": w,
            "original_height": h,
            "skew_angle_deg": round(float(skew_angle), 2),
            "preprocessed": True,
            "grayscale": True,
            "binarized": True
        }
        
        return binarized, telemetry
