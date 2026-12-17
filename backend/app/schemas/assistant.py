from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field
from app.schemas.preferences import PreferencesResponse


class IntentType(str, Enum):
    """Strict allow-list of everything the SAKSHAM assistant is permitted to do."""
    CHANGE_LANGUAGE = "CHANGE_LANGUAGE"
    CHANGE_TEXT_SIZE = "CHANGE_TEXT_SIZE"
    TOGGLE_HIGH_CONTRAST = "TOGGLE_HIGH_CONTRAST"
    TOGGLE_READ_ALOUD = "TOGGLE_READ_ALOUD"
    READ_DOCUMENT = "READ_DOCUMENT"
    DESCRIBE_SCENE = "DESCRIBE_SCENE"
    RECOGNIZE_CURRENCY = "RECOGNIZE_CURRENCY"
    SPEECH_TO_TEXT = "SPEECH_TO_TEXT"
    TEXT_TO_SPEECH = "TEXT_TO_SPEECH"
    SPEECH_TO_SIGN = "SPEECH_TO_SIGN"
    FIND_NEARBY_PLACE = "FIND_NEARBY_PLACE"
    EMERGENCY_SOS = "EMERGENCY_SOS"
    CREATE_REMINDER = "CREATE_REMINDER"
    GENERAL_HELP = "GENERAL_HELP"
    UNKNOWN = "UNKNOWN"


class IntentExtraction(BaseModel):
    """Exact JSON blueprint Gemini must return (never raw code or SQL)."""
    intent: IntentType
    target_language: str = Field(
        default="",
        description="Set to 'en', 'hi', or 'mr' ONLY when intent is CHANGE_LANGUAGE, else empty string.",
    )
    target_font_size: str = Field(
        default="",
        description="Set to 'normal', 'large', or 'extra_large' ONLY when intent is CHANGE_TEXT_SIZE, else empty string.",
    )
    toggle_value: Optional[bool] = Field(
        default=None,
        description="Set to true or false ONLY for TOGGLE_HIGH_CONTRAST or TOGGLE_READ_ALOUD, else null.",
    )
    reply_text: str = Field(
        description="Short, warm, accessible confirmation reply in the user's interface language."
    )


class AssistantCommandRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=500)
    spoken_language: Optional[str] = None  # e.g., 'en', 'hi', 'mr'


class AssistantCommandResponse(BaseModel):
    intent: IntentType
    action: str  # "PREFERENCES_UPDATED", "NAVIGATE", "RESPOND"
    reply_text: str
    target_route: Optional[str] = None
    updated_preferences: Optional[PreferencesResponse] = None
    engine: str  # "gemini" or "fallback"