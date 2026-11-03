import os
import shutil
from pathlib import Path
from pydantic import BaseModel

class Settings(BaseModel):
    HOST: str = os.getenv("OCR_SERVICE_HOST", "0.0.0.0")
    PORT: int = int(os.getenv("OCR_SERVICE_PORT", "8000"))
    LOG_LEVEL: str = os.getenv("LOG_LEVEL", "info")
    OCR_PROVIDER: str = os.getenv("OCR_PROVIDER", "rapidocr")  # "rapidocr", "tesseract", "cloud", "mock"
    
    # Cloud OCR Settings (AWS Textract / Google Document AI)
    AWS_REGION: str = os.getenv("AWS_REGION", "us-east-1")
    AWS_ACCESS_KEY_ID: str = os.getenv("AWS_ACCESS_KEY_ID", "")
    AWS_SECRET_ACCESS_KEY: str = os.getenv("AWS_SECRET_ACCESS_KEY", "")
    
    # Path to local Tesseract executable
    TESSERACT_CMD: str = os.getenv("TESSERACT_CMD", "")

    def get_tesseract_cmd(self) -> str:
        if self.TESSERACT_CMD and Path(self.TESSERACT_CMD).is_file():
            return self.TESSERACT_CMD
        
        # Check standard Windows installation path
        default_win_path = Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe")
        if default_win_path.is_file():
            return str(default_win_path)
            
        default_win_x86_path = Path(r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe")
        if default_win_x86_path.is_file():
            return str(default_win_x86_path)
        
        # Check PATH
        which_tess = shutil.which("tesseract")
        if which_tess:
            return which_tess
            
        return "tesseract"

settings = Settings()
