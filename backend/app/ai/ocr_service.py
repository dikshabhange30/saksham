import logging
import os
import shutil
import cv2
import numpy as np
import pytesseract
from google import genai
from google.genai import types
from app.core.config import settings
from app.schemas.ocr import GeminiOCRResult

logger = logging.getLogger(__name__)

BLUR_THRESHOLD = 80.0
CONFIDENCE_THRESHOLD = 60.0

# Indian documents often mix Devanagari script with English numbers/dates
TESS_LANG_MAP = {
    "en": "eng",
    "hi": "hin+eng",
    "mr": "mar+eng",
    "auto": "eng+hin+mar",
}

LOW_CONFIDENCE_WARNINGS = {
    "en": "The text was hard to read clearly. Please retake the photo in better lighting and hold the camera steady.",
    "hi": "टेक्स्ट साफ़ पढ़ा नहीं जा सका। कृपया अच्छी रोशनी में कैमरा स्थिर रखकर दोबारा फोटो लें।",
    "mr": "मजकूर स्पष्ट वाचता आला नाही. कृपया चांगल्या प्रकाशात कॅमेरा स्थिर ठेवून पुन्हा फोटो काढा.",
}

NO_TEXT_WARNINGS = {
    "en": "No readable text was found in this image. Please make sure the document is clearly visible.",
    "hi": "इस तस्वीर में कोई पठनीय टेक्स्ट नहीं मिला। कृपया सुनिश्चित करें कि दस्तावेज़ साफ़ दिखाई दे।",
    "mr": "या फोटोमध्ये वाचण्यायोग्य मजकूर सापडला नाही. कृपया कागदपत्र स्पष्ट दिसत असल्याची खात्री करा.",
}


def _resolve_tesseract_path() -> str | None:
    if settings.TESSERACT_CMD and os.path.isfile(settings.TESSERACT_CMD):
        return settings.TESSERACT_CMD
    found_in_path = shutil.which("tesseract")
    if found_in_path:
        return found_in_path
    default_win = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
    if os.path.isfile(default_win):
        return default_win
    return None


def _preprocess_image_for_ocr(image_bytes: bytes) -> tuple[np.ndarray, bool]:
    """
    Uses OpenCV in memory to:
    1. Convert image to grayscale.
    2. Measure sharpness via Laplacian variance (blur detection).
    3. Denoise and binarize (Otsu thresholding) for sharper OCR accuracy.
    """
    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not decode image bytes with OpenCV.")

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # Sharpness check: low variance means blurry or blank image
    sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    is_blurry = sharpness < BLUR_THRESHOLD

    blurred = cv2.GaussianBlur(gray, (3, 3), 0)
    _, thresh = cv2.threshold(blurred, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    return thresh, is_blurry


def _run_gemini_ocr(image_bytes: bytes, mime_type: str, language: str) -> tuple[str, float]:
    client = genai.Client(api_key=settings.GEMINI_API_KEY.strip())
    prompt = (
        "Extract all readable text accurately from this document image. "
        f"Expected language hint: {language} (English/Hindi/Marathi). "
        "Return ONLY the text as it appears without adding commentary."
    )
    response = client.models.generate_content(
        model=settings.GEMINI_MODEL,
        contents=[
            types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
            prompt,
        ],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=GeminiOCRResult,
            temperature=0.0,
        ),
    )
    parsed = GeminiOCRResult.model_validate_json(response.text)
    return parsed.extracted_text.strip(), round(float(parsed.confidence), 2)


def extract_text_from_image(
    image_bytes: bytes,
    mime_type: str,
    language: str = "en",
) -> dict:
    """
    Extracts text using OpenCV + Tesseract OCR (primary),
    falling back to Gemini OCR or an offline setup notice if Tesseract is unavailable.
    """
    processed_img, is_blurry = _preprocess_image_for_ocr(image_bytes)
    warn_lang = language if language in LOW_CONFIDENCE_WARNINGS else "en"

    # 1. Primary Engine: Local Tesseract OCR
    tess_path = _resolve_tesseract_path()
    if tess_path:
        try:
            pytesseract.pytesseract.tesseract_cmd = tess_path
            tess_lang = TESS_LANG_MAP.get(language, "eng")
            data = pytesseract.image_to_data(
                processed_img,
                lang=tess_lang,
                output_type=pytesseract.Output.DICT,
            )

            words: list[str] = []
            confidences: list[float] = []
            for word, conf in zip(data["text"], data["conf"]):
                cleaned_word = word.strip()
                try:
                    conf_val = float(conf)
                except (TypeError, ValueError):
                    conf_val = -1.0
                if cleaned_word:
                    words.append(cleaned_word)
                    if conf_val >= 0:
                        confidences.append(conf_val)

            extracted_text = " ".join(words).strip()
            avg_conf = round(sum(confidences) / len(confidences), 2) if confidences else 0.0
            low_confidence = is_blurry or (avg_conf < CONFIDENCE_THRESHOLD) or not extracted_text

            warning_message = ""
            if not extracted_text:
                warning_message = NO_TEXT_WARNINGS[warn_lang]
            elif low_confidence:
                warning_message = LOW_CONFIDENCE_WARNINGS[warn_lang]

            return {
                "extracted_text": extracted_text,
                "confidence": avg_conf,
                "is_blurry": is_blurry,
                "low_confidence": low_confidence,
                "warning_message": warning_message,
                "engine": "tesseract",
            }
        except Exception as exc:
            logger.warning("Tesseract OCR failed (%s), checking fallback.", type(exc).__name__)

    # 2. Secondary Fallback: Gemini Vision OCR (if API key is configured)
    api_key = settings.GEMINI_API_KEY.strip()
    if api_key and not api_key.startswith("your_"):
        try:
            extracted_text, confidence = _run_gemini_ocr(image_bytes, mime_type, language)
            low_confidence = is_blurry or (confidence < CONFIDENCE_THRESHOLD) or not extracted_text
            warning_message = ""
            if not extracted_text:
                warning_message = NO_TEXT_WARNINGS[warn_lang]
            elif low_confidence:
                warning_message = LOW_CONFIDENCE_WARNINGS[warn_lang]

            return {
                "extracted_text": extracted_text,
                "confidence": confidence,
                "is_blurry": is_blurry,
                "low_confidence": low_confidence,
                "warning_message": warning_message,
                "engine": "gemini_ocr",
            }
        except Exception as exc:
            logger.warning("Gemini OCR fallback failed: %s", type(exc).__name__)

    # 3. Safe Offline Notice (never crashes with 500)
    return {
        "extracted_text": "",
        "confidence": 0.0,
        "is_blurry": is_blurry,
        "low_confidence": True,
        "warning_message": (
            "OCR engine is not installed yet. Install Tesseract-OCR (with eng, hin, mar packs) "
            "or add GEMINI_API_KEY in backend/.env."
        ),
        "engine": "fallback",
    }