from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

class BoundingBox(BaseModel):
    x: float = Field(..., ge=0.0, le=1.0, description="Normalized X coordinate (0.0 to 1.0)")
    y: float = Field(..., ge=0.0, le=1.0, description="Normalized Y coordinate (0.0 to 1.0)")
    width: float = Field(..., ge=0.0, le=1.0, description="Normalized width (0.0 to 1.0)")
    height: float = Field(..., ge=0.0, le=1.0, description="Normalized height (0.0 to 1.0)")

class OcrWordToken(BaseModel):
    text: str
    confidence: Optional[float] = Field(None, ge=0.0, le=1.0, description="OCR confidence score (0.0 to 1.0)")
    bbox: BoundingBox

class OcrLine(BaseModel):
    text: str
    confidence: Optional[float] = Field(None, ge=0.0, le=1.0)
    bbox: BoundingBox
    words: List[OcrWordToken] = Field(default_factory=list)

class OcrPage(BaseModel):
    page_number: int = Field(..., ge=1)
    width: int = Field(..., ge=1)
    height: int = Field(..., ge=1)
    text: str
    lines: List[OcrLine] = Field(default_factory=list)

class OcrProcessResponse(BaseModel):
    success: bool
    document_id: Optional[str] = None
    provider: str
    execution_time_ms: int
    total_pages: int
    full_text: str
    pages: List[OcrPage] = Field(default_factory=list)
    average_confidence: Optional[float] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)
    error: Optional[str] = None
