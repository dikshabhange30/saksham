from sqlalchemy.orm import Session
from app.ai.currency_service import recognize_indian_banknote
from app.models.user import User, UserPreferences
from app.schemas.currency import CurrencyRecognizeResponse
from app.utils.image_validator import validate_and_prepare_image

DISCLAIMERS = {
    "en": "Assistive estimate only. SAKSHAM does not verify genuine vs. counterfeit banknotes.",
    "hi": "यह केवल सहायता के लिए अनुमान है। सक्षम असली या नकली नोट की पुष्टि नहीं करता।",
    "mr": "हा केवळ मदतीसाठी अंदाज आहे. सक्षम नोट खरी की बनावट याची खात्री देत नाही.",
}

TOO_DARK_MESSAGES = {
    "en": "The photo is too dark to identify the currency note safely. Please move to brighter light and try again.",
    "hi": "नोट सुरक्षित रूप से पहचानने के लिए तस्वीर बहुत अंधेरी है। कृपया बेहतर रोशनी में दोबारा प्रयास करें।",
    "mr": "नोट सुरक्षितपणे ओळखण्यासाठी फोटो खूप गडद आहे. कृपया चांगल्या प्रकाशात पुन्हा प्रयत्न करा.",
}

UNCERTAIN_MESSAGES = {
    "en": "I am not confident enough to identify this note. Please hold a single note flat in clear lighting and take another photo.",
    "hi": "मैं इस नोट को निश्चित रूप से पहचान नहीं पाया। कृपया अच्छी रोशनी में एक नोट सीधा पकड़कर दोबारा फोटो लें।",
    "mr": "मला ही नोट खात्रीशीरपणे ओळखता आली नाही. कृपया चांगल्या प्रकाशात एकच नोट सरळ धरून पुन्हा फोटो काढा.",
}

OFFLINE_MESSAGES = {
    "en": "Your photo was verified in memory, but currency recognition is currently offline (add GEMINI_API_KEY in backend/.env or connect a local trained model).",
    "hi": "आपकी तस्वीर जाँच ली गई है, लेकिन नोट पहचान सेवा अभी ऑफ़लाइन है (backend/.env में GEMINI_API_KEY जोड़ें)।",
    "mr": "तुमचा फोटो तपासला गेला आहे, पण नोट ओळखण्याची सेवा सध्या ऑफलाइन आहे (backend/.env मध्ये GEMINI_API_KEY जोडा).",
}


def _build_recognized_message(denomination: int, confidence: float, lang: str) -> str:
    conf_rounded = round(confidence)
    if lang == "hi":
        return f"यह ₹{denomination} का भारतीय नोट प्रतीत होता है ({conf_rounded}% विश्वसनीयता)।"
    if lang == "mr":
        return f"ही ₹{denomination} ची भारतीय नोट असल्याचे दिसते ({conf_rounded}% अचूकता)."
    return f"This appears to be a ₹{denomination} Indian Rupee note ({conf_rounded}% confidence)."


def process_currency_recognition(
    raw_bytes: bytes,
    current_user: User,
    db: Session,
) -> CurrencyRecognizeResponse:
    # 1. Reuse our secure in-memory image validator
    clean_bytes, mime_type = validate_and_prepare_image(raw_bytes)

    # 2. Load user's saved interface language from PostgreSQL
    prefs = (
        db.query(UserPreferences)
        .filter(UserPreferences.user_id == current_user.id)
        .first()
    )
    lang = prefs.ui_language if prefs and prefs.ui_language in DISCLAIMERS else "en"

    # 3. Run isolated currency recognition pipeline
    result = recognize_indian_banknote(clean_bytes, mime_type)

    if result["is_too_dark"]:
        spoken_message = TOO_DARK_MESSAGES[lang]
    elif result["engine"] == "fallback":
        spoken_message = OFFLINE_MESSAGES[lang]
    elif result["is_uncertain"] or result["denomination"] is None:
        spoken_message = UNCERTAIN_MESSAGES[lang]
    else:
        spoken_message = _build_recognized_message(
            result["denomination"], result["confidence"], lang
        )

    return CurrencyRecognizeResponse(
        denomination=result["denomination"],
        currency_code="INR",
        confidence=result["confidence"],
        is_uncertain=result["is_uncertain"],
        is_blurry=result["is_blurry"],
        is_too_dark=result["is_too_dark"],
        spoken_message=spoken_message,
        disclaimer=DISCLAIMERS[lang],
        language=lang,
        engine=result["engine"],
    )