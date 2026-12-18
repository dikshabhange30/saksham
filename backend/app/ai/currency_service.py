import logging
import cv2
import numpy as np
from google import genai
from google.genai import types
from app.core.config import settings
from app.schemas.currency import GeminiCurrencyResult

logger = logging.getLogger(__name__)

SUPPORTED_DENOMINATIONS = {10, 20, 50, 100, 200, 500}
CONFIDENCE_THRESHOLD = 80.0
BLUR_THRESHOLD = 70.0
DARKNESS_THRESHOLD = 40.0  # Mean grayscale brightness (0 = pure black, 255 = pure white)


def assess_banknote_image_quality(image_bytes: bytes) -> tuple[bool, bool]:
    """
    Uses OpenCV in memory to check if the banknote photo is blurry or too dark.
    Returns (is_blurry, is_too_dark).
    """
    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not decode image bytes with OpenCV.")

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    brightness = float(np.mean(gray))

    is_blurry = sharpness < BLUR_THRESHOLD
    is_too_dark = brightness < DARKNESS_THRESHOLD
    return is_blurry, is_too_dark


def _run_gemini_currency_classifier(image_bytes: bytes, mime_type: str) -> GeminiCurrencyResult:
    client = genai.Client(api_key=settings.GEMINI_API_KEY.strip())
    prompt = (
        "Identify the single Indian Rupee banknote shown in this image. "
        "Supported denominations are ONLY: 10, 20, 50, 100, 200, 500. "
        "If no Indian banknote is visible, multiple different notes overlap, or you are unsure, "
        "return denomination='UNKNOWN' and a low confidence score. "
        "Do NOT guess and do NOT claim authenticity."
    )
    response = client.models.generate_content(
        model=settings.GEMINI_MODEL,
        contents=[
            types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
            prompt,
        ],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=GeminiCurrencyResult,
            temperature=0.0,
        ),
    )
    return GeminiCurrencyResult.model_validate_json(response.text)


def recognize_indian_banknote(image_bytes: bytes, mime_type: str) -> dict:
    """
    Isolated inference pipeline for Indian currency recognition.
    Future research upgrade: swap in a custom-trained local CNN/YOLOv8n model right here
    without touching API routes or frontend code.
    """
    is_blurry, is_too_dark = assess_banknote_image_quality(image_bytes)

    # Reject extremely dark photos immediately to avoid dangerous guesses
    if is_too_dark:
        return {
            "denomination": None,
            "confidence": 0.0,
            "is_uncertain": True,
            "is_blurry": is_blurry,
            "is_too_dark": True,
            "engine": "quality_gate",
        }

    api_key = settings.GEMINI_API_KEY.strip()
    if not api_key or api_key.startswith("your_"):
        return {
            "denomination": None,
            "confidence": 0.0,
            "is_uncertain": True,
            "is_blurry": is_blurry,
            "is_too_dark": False,
            "engine": "fallback",
        }

    try:
        parsed = _run_gemini_currency_classifier(image_bytes, mime_type)
        confidence = round(float(parsed.confidence), 2)

        # Enforce strict safety threshold in Python (never blindly trust raw model output)
        predicted_denom = None
        if parsed.denomination != "UNKNOWN":
            candidate = int(parsed.denomination)
            if candidate in SUPPORTED_DENOMINATIONS:
                predicted_denom = candidate

        meets_threshold = (
            predicted_denom is not None
            and confidence >= CONFIDENCE_THRESHOLD
            and not (is_blurry and confidence < 90.0)
        )

        if not meets_threshold:
            return {
                "denomination": None,
                "confidence": confidence,
                "is_uncertain": True,
                "is_blurry": is_blurry,
                "is_too_dark": False,
                "engine": "gemini_vision",
            }

        return {
            "denomination": predicted_denom,
            "confidence": confidence,
            "is_uncertain": False,
            "is_blurry": is_blurry,
            "is_too_dark": False,
            "engine": "gemini_vision",
        }
    except Exception as exc:
        logger.warning("Currency recognition failed, returning safe uncertain fallback: %s", type(exc).__name__)
        return {
            "denomination": None,
            "confidence": 0.0,
            "is_uncertain": True,
            "is_blurry": is_blurry,
            "is_too_dark": False,
            "engine": "fallback",
        }