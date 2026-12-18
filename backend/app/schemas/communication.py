from typing import Literal, Optional
from pydantic import BaseModel, Field


class GeminiISLGlossResult(BaseModel):
    """Exact JSON schema returned by Gemini for ISL gloss normalization."""
    gloss_tokens: list[str] = Field(
        default_factory=list,
        description=(
            "Ordered Indian Sign Language (ISL) SOV gloss tokens in UPPERCASE English "
            "(e.g., ['I', 'WATER', 'NEED']). Prefer tokens from the provided verified lexicon."
        ),
    )


class TextToISLRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=300)
    source_language: Optional[str] = None  # 'en', 'hi', 'mr', or None


class ISLSignStep(BaseModel):
    gloss: str
    display_label: str
    sign_type: Literal["lexicon", "fingerspell"]
    category: str
    hand_cue: str
    icon: str


class TextToISLResponse(BaseModel):
    original_text: str
    isl_gloss: list[str]
    steps: list[ISLSignStep]
    lexicon_coverage_percent: float
    language: str
    engine: str  # "gemini_gloss" or "fallback_lexicon"
    note: str


class ISLLexiconEntry(BaseModel):
    gloss: str
    label: str
    category: str
    hand_cue: str
    icon: str


class QuickPhraseItem(BaseModel):
    id: str
    category: str
    text: str
    isl_gloss: list[str]


class QuickPhrasesResponse(BaseModel):
    language: str
    phrases: list[QuickPhraseItem]