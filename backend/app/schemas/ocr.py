from pydantic import BaseModel, Field


class GeminiOCRResult(BaseModel):
    """Structured fallback schema if Gemini Vision performs OCR."""
    extracted_text: str = Field(
        default="",
        description="Exact visible text extracted from the document image, preserving line breaks. Empty string if no readable text.",
    )
    confidence: float = Field(
        default=80.0,
        description="Estimated reading confidence from 0 to 100.",
    )


class OCRExtractResponse(BaseModel):
    extracted_text: str
    language: str
    confidence: float
    is_blurry: bool
    low_confidence: bool
    warning_message: str
    engine: str  # "tesseract", "gemini_ocr", or "fallback"