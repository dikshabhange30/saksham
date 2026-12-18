from typing import Literal, Optional
from pydantic import BaseModel, Field


class GeminiCurrencyResult(BaseModel):
    """Exact JSON blueprint returned by the vision model."""
    denomination: Literal["10", "20", "50", "100", "200", "500", "UNKNOWN"] = Field(
        description="Predicted Indian Rupee banknote denomination, or 'UNKNOWN' if not clearly a single supported Indian banknote."
    )
    confidence: float = Field(
        ge=0.0,
        le=100.0,
        description="Confidence percentage from 0 to 100. Be conservative if lighting, angle, or focus is poor.",
    )
    visual_cue: str = Field(
        default="",
        description="Brief visible clue such as note color or printed numeral; empty if unknown.",
    )


class CurrencyRecognizeResponse(BaseModel):
    denomination: Optional[int] = None
    currency_code: str = "INR"
    confidence: float
    is_uncertain: bool
    is_blurry: bool
    is_too_dark: bool
    spoken_message: str
    disclaimer: str
    language: str
    engine: str  # "gemini_vision", "local_model", or "fallback"