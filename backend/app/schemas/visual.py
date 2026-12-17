from pydantic import BaseModel, Field


class VisionAnalysis(BaseModel):
    """Exact JSON schema returned by Gemini Vision."""
    description: str = Field(
        description="Clear, concise scene description (2-4 sentences) suitable for a blind or low-vision user, mentioning approximate positions like left, center, right, near, or far."
    )
    objects_detected: list[str] = Field(
        default_factory=list,
        description="Short list of main visible objects (max 8 items).",
    )
    safety_note: str = Field(
        default="",
        description="Any visible potential hazard such as stairs, wet floor, obstacles, or approaching vehicles; empty string if none.",
    )


class VisualDescribeResponse(BaseModel):
    description: str
    objects_detected: list[str]
    safety_note: str
    language: str
    engine: str  # "gemini" or "fallback"