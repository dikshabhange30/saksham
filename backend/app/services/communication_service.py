from sqlalchemy.orm import Session
from app.ai.isl_service import (
    ISL_LEXICON,
    build_isl_sign_steps,
    convert_text_to_isl_gloss,
)
from app.models.user import User, UserPreferences
from app.schemas.communication import (
    ISLLexiconEntry,
    ISLSignStep,
    QuickPhraseItem,
    QuickPhrasesResponse,
    TextToISLResponse,
)

ISL_NOTES = {
    "en": "Verified ISL gloss sequence with automatic fingerspelling for words outside the core dictionary.",
    "hi": "सत्यापित भारतीय सांकेतिक भाषा (ISL) क्रम — शब्दकोश के बाहर के शब्दों के लिए फिंगरस्पेलिंग उपयोग की गई है।",
    "mr": "प्रमाणित भारतीय सांकेतिक भाषा (ISL) क्रम — शब्दकोशाबाहेरील शब्दांसाठी फिंगरस्पेलिंग वापरले आहे.",
}

NO_SIGNS_NOTES = {
    "en": "Could not map words from this sentence offline. Try simpler words like 'I need water' or 'Help'.",
    "hi": "ऑफ़लाइन मोड में इस वाक्य के संकेत नहीं मिले। कृपया 'मुझे पानी चाहिए' या 'मदद' जैसे सरल शब्द आज़माएँ।",
    "mr": "ऑफलाइन मोडमध्ये या वाक्याचे संकेत सापडले नाहीत. कृपया 'मला पाणी हवे' किंवा 'मदत' असे सोपे शब्द वापरून पहा.",
}

QUICK_PHRASES_DATA = [
    {
        "id": "need_water",
        "category": "daily",
        "text": {"en": "I need water, please.", "hi": "कृपया मुझे पानी चाहिए।", "mr": "कृपया मला पाणी हवे आहे."},
        "isl_gloss": ["I", "WATER", "NEED", "PLEASE"],
    },
    {
        "id": "need_help",
        "category": "emergency",
        "text": {"en": "Please help me.", "hi": "कृपया मेरी मदद करें।", "mr": "कृपया मला मदत करा."},
        "isl_gloss": ["PLEASE", "I", "HELP"],
    },
    {
        "id": "call_family",
        "category": "emergency",
        "text": {"en": "Please call my family.", "hi": "कृपया मेरे परिवार को कॉल करें।", "mr": "कृपया माझ्या कुटुंबाला कॉल करा."},
        "isl_gloss": ["PLEASE", "FAMILY", "CALL"],
    },
    {
        "id": "need_medicine",
        "category": "medical",
        "text": {"en": "I need medicine.", "hi": "मुझे दवाई चाहिए।", "mr": "मला औषध हवे आहे."},
        "isl_gloss": ["I", "MEDICINE", "NEED"],
    },
    {
        "id": "where_hospital",
        "category": "medical",
        "text": {"en": "Where is the hospital?", "hi": "अस्पताल कहाँ है?", "mr": "रुग्णालय कुठे आहे?"},
        "isl_gloss": ["HOSPITAL", "WHERE"],
    },
    {
        "id": "have_pain",
        "category": "medical",
        "text": {"en": "I am in pain. I need a doctor.", "hi": "मुझे दर्द हो रहा है। मुझे डॉक्टर चाहिए।", "mr": "मला वेदना होत आहेत. मला डॉक्टर हवे आहेत."},
        "isl_gloss": ["I", "PAIN", "DOCTOR", "NEED"],
    },
    {
        "id": "wait_please",
        "category": "basic",
        "text": {"en": "Please wait a moment.", "hi": "कृपया थोड़ा इंतज़ार करें।", "mr": "कृपया थोडी वाट पहा."},
        "isl_gloss": ["PLEASE", "WAIT"],
    },
    {
        "id": "thank_you",
        "category": "greeting",
        "text": {"en": "Thank you very much.", "hi": "आपका बहुत धन्यवाद।", "mr": "तुमचे खूप धन्यवाद."},
        "isl_gloss": ["THANK_YOU"],
    },
]


def _get_user_language(current_user: User, db: Session) -> str:
    prefs = (
        db.query(UserPreferences)
        .filter(UserPreferences.user_id == current_user.id)
        .first()
    )
    if prefs and prefs.ui_language in {"en", "hi", "mr"}:
        return prefs.ui_language
    return "en"


def process_text_to_isl(
    text: str,
    current_user: User,
    db: Session,
) -> TextToISLResponse:
    cleaned_text = " ".join(text.strip().split())
    ui_lang = _get_user_language(current_user, db)

    gloss_tokens, engine = convert_text_to_isl_gloss(cleaned_text)
    raw_steps, coverage = build_isl_sign_steps(gloss_tokens, ui_language=ui_lang)

    note = ISL_NOTES[ui_lang] if raw_steps else NO_SIGNS_NOTES[ui_lang]

    return TextToISLResponse(
        original_text=cleaned_text,
        isl_gloss=gloss_tokens,
        steps=[ISLSignStep(**step) for step in raw_steps],
        lexicon_coverage_percent=coverage,
        language=ui_lang,
        engine=engine,
        note=note,
    )


def list_isl_lexicon(current_user: User, db: Session) -> list[ISLLexiconEntry]:
    ui_lang = _get_user_language(current_user, db)
    return [
        ISLLexiconEntry(
            gloss=gloss,
            label=entry["labels"].get(ui_lang, entry["labels"]["en"]),
            category=entry["category"],
            hand_cue=entry["cue"],
            icon=entry["icon"],
        )
        for gloss, entry in sorted(ISL_LEXICON.items())
    ]


def list_quick_phrases(current_user: User, db: Session) -> QuickPhrasesResponse:
    ui_lang = _get_user_language(current_user, db)
    items = [
        QuickPhraseItem(
            id=item["id"],
            category=item["category"],
            text=item["text"].get(ui_lang, item["text"]["en"]),
            isl_gloss=item["isl_gloss"],
        )
        for item in QUICK_PHRASES_DATA
    ]
    return QuickPhrasesResponse(language=ui_lang, phrases=items)