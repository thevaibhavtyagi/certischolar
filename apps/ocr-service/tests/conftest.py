import os
import sys
from pathlib import Path
import pytest

# Add app directory to Python path
service_root = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(service_root))

# Enable controlled mock OCR for unit tests when Tesseract binary is absent on host
os.environ["ALLOW_MOCK_OCR"] = "true"
