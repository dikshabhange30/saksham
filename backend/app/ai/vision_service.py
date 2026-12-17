import logging
from typing import Optional
from google import genai
from google.genai import types
from app.core.config import settings
from app.schemas.visual import VisionAnalysis

logger = logging.getLogger(__name__)

LANG_NAMES = {
    "en": "English",
    "hi": "Hindi (Devanagari script)",
    "mr": "Marathi (Devanagari script)",
}


def _build_vision_prompt(ui_language: str, question: Optional[str]) -> str:
    reply_lang = LANG_NAMES.get(ui_language, "English")
    base_instruction = (
        "You are SAKSHAM's Visual Assistant helping a blind or visually impaired person in India. "
        f"Write every field strictly in {reply_lang}. "
        "Describe what is visible clearly and calmly, noting approximate locations (left, center, right, foreground, background). "
        "If the image is blurry or too dark to tell reliably, say so honestly instead of guessing. "
        "Never claim guaranteed obstacle-free navigation."
    )
    if question and question.strip():
        return f"{base_instruction}\nUser follow-up question: {question.strip()}"
    return f"{base_instruction}\nDescribe the scene in front of the user."


def _fallback_vision_analysis(ui_language: str) -> VisionAnalysis:
    messages = {
        "en": (
            "Your photo was securely verified in memory, but live AI vision is currently offline "
            "(add GEMINI_API_KEY in backend/.env to enable real-time scene descriptions)."
        ),
        "hi": (
            "आपकी तस्वीर सुरक्षित रूप से जाँच ली गई है, लेकिन लाइव AI विज़न अभी ऑफ़लाइन है "
            "(लाइव दृश्य विवरण के लिए backend/.env में GEMINI_API_KEY जोड़ें)।"
        ),
        "mr": (
            "तुमचा फोटो सुरक्षितपणे तपासला गेला आहे, पण लाइव्ह AI व्हिजन सध्या ऑफलाइन आहे "
            "(लाइव्ह वर्णनासाठी backend/.env मध्ये GEMINI_API_KEY जोडा)."
        ),
    }
    return VisionAnalysis(
        description=messages.get(ui_language, messages["en"]),
        objects_detected=[],
        safety_note="",
    )


def analyze_scene(
    image_bytes: bytes,
    mime_type: str,
    ui_language: str = "en",
    question: Optional[str] = None,
) -> tuple[VisionAnalysis, str]:
    api_key = settings.GEMINI_API_KEY.strip()
    if not api_key or api_key.startswith("your_"):
        return _fallback_vision_analysis(ui_language), "fallback"

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=[
                types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
                _build_vision_prompt(ui_language, question),
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=VisionAnalysis,
                temperature=0.2,
            ),
        )
        analysis = VisionAnalysis.model_validate_json(response.text)
        return analysis, "gemini"
    except Exception as exc:
        logger.warning("Gemini vision call failed, using fallback: %s", type(exc).__name__)
        return _fallback_vision_analysis(ui_language), "fallback"