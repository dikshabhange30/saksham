import logging
import re
from google import genai
from google.genai import types
from app.core.config import settings
from app.schemas.communication import GeminiISLGlossResult

logger = logging.getLogger(__name__)

# Curated verified ISL vocabulary (can later attach custom SVG/video clip URLs per gloss)
ISL_LEXICON: dict[str, dict] = {
    "HELLO": {
        "category": "greeting",
        "icon": "👋",
        "labels": {"en": "Hello", "hi": "नमस्ते", "mr": "नमस्कार"},
        "cue": "Raise open right hand near temple/shoulder and gently wave outward.",
    },
    "THANK_YOU": {
        "category": "greeting",
        "icon": "🙏",
        "labels": {"en": "Thank You", "hi": "धन्यवाद", "mr": "धन्यवाद"},
        "cue": "Touch fingertips to chin and move flat hand forward and slightly downward.",
    },
    "PLEASE": {
        "category": "greeting",
        "icon": "🤲",
        "labels": {"en": "Please", "hi": "कृपया", "mr": "कृपया"},
        "cue": "Place flat open hand over center of chest and move in a smooth circle.",
    },
    "SORRY": {
        "category": "greeting",
        "icon": "🙇",
        "labels": {"en": "Sorry", "hi": "माफ़ कीजिए", "mr": "माफ करा"},
        "cue": "Make a closed fist over the chest and rotate in a small circular motion.",
    },
    "YES": {
        "category": "basic",
        "icon": "✅",
        "labels": {"en": "Yes", "hi": "हाँ", "mr": "होय"},
        "cue": "Nod head gently while moving closed fist up and down at the wrist.",
    },
    "NO": {
        "category": "basic",
        "icon": "❌",
        "labels": {"en": "No", "hi": "नहीं", "mr": "नाही"},
        "cue": "Shake head gently while waving raised index finger side to side.",
    },
    "HELP": {
        "category": "emergency",
        "icon": "🆘",
        "labels": {"en": "Help", "hi": "मदद", "mr": "मदत"},
        "cue": "Place closed thumbs-up fist on flat open palm and lift both hands upward together.",
    },
    "EMERGENCY": {
        "category": "emergency",
        "icon": "🚨",
        "labels": {"en": "Emergency", "hi": "आपातकाल", "mr": "आपत्कालीन"},
        "cue": "Hold raised hand in front of shoulder and shake urgently side to side.",
    },
    "WATER": {
        "category": "daily",
        "icon": "💧",
        "labels": {"en": "Water", "hi": "पानी", "mr": "पाणी"},
        "cue": "Hold thumb up or cup fingers like holding a glass and tilt gently toward mouth.",
    },
    "FOOD": {
        "category": "daily",
        "icon": "🍽️",
        "labels": {"en": "Food", "hi": "खाना", "mr": "जेवण"},
        "cue": "Bring bunched fingertips together and tap near mouth twice.",
    },
    "MEDICINE": {
        "category": "medical",
        "icon": "💊",
        "labels": {"en": "Medicine", "hi": "दवाई", "mr": "औषध"},
        "cue": "Rub fingertip gently in a small circle on the center of the opposite open palm.",
    },
    "DOCTOR": {
        "category": "medical",
        "icon": "🩺",
        "labels": {"en": "Doctor", "hi": "डॉक्टर", "mr": "डॉक्टर"},
        "cue": "Tap two fingers gently on the inside of the opposite wrist (checking pulse).",
    },
    "HOSPITAL": {
        "category": "medical",
        "icon": "🏥",
        "labels": {"en": "Hospital", "hi": "अस्पताल", "mr": "रुग्णालय"},
        "cue": "Trace a plus (+) cross sign on the upper arm using two fingers.",
    },
    "PAIN": {
        "category": "medical",
        "icon": "🩹",
        "labels": {"en": "Pain", "hi": "दर्द", "mr": "वेदना / दुखणे"},
        "cue": "Point both index fingers toward each other and twist slightly with concerned expression.",
    },
    "STOP": {
        "category": "basic",
        "icon": "✋",
        "labels": {"en": "Stop", "hi": "रुकें", "mr": "थांबा"},
        "cue": "Hold flat palm upright facing forward firmly.",
    },
    "WAIT": {
        "category": "basic",
        "icon": "⏳",
        "labels": {"en": "Wait", "hi": "इंतज़ार करें", "mr": "वाट पहा"},
        "cue": "Hold both hands open palm-up at waist level and wiggle fingers gently.",
    },
    "CALL": {
        "category": "emergency",
        "icon": "📞",
        "labels": {"en": "Call", "hi": "कॉल करें", "mr": "कॉल करा"},
        "cue": "Extend thumb and little finger like a phone receiver and hold near ear.",
    },
    "FAMILY": {
        "category": "daily",
        "icon": "👨‍👩‍👧‍👦",
        "labels": {"en": "Family", "hi": "परिवार", "mr": "कुटुंब"},
        "cue": "Bring both hands together in front and sweep outward into a full circle.",
    },
    "HOME": {
        "category": "daily",
        "icon": "🏠",
        "labels": {"en": "Home", "hi": "घर", "mr": "घर"},
        "cue": "Touch fingertips of both hands together above chest to form a roof shape.",
    },
    "MONEY": {
        "category": "daily",
        "icon": "💵",
        "labels": {"en": "Money", "hi": "पैसे", "mr": "पैसे"},
        "cue": "Rub thumb across fingertips of the same hand twice.",
    },
    "WHERE": {
        "category": "question",
        "icon": "📍",
        "labels": {"en": "Where", "hi": "कहाँ", "mr": "कुठे"},
        "cue": "Hold index finger upright and wave side to side with raised eyebrows.",
    },
    "WHAT": {
        "category": "question",
        "icon": "❓",
        "labels": {"en": "What", "hi": "क्या", "mr": "काय"},
        "cue": "Hold both palms open facing upward and shrug slightly.",
    },
    "WHO": {
        "category": "question",
        "icon": "🧑",
        "labels": {"en": "Who", "hi": "कौन", "mr": "कोण"},
        "cue": "Circle index finger gently in front of chin with questioning expression.",
    },
    "I": {
        "category": "pronoun",
        "icon": "👉",
        "labels": {"en": "I / Me", "hi": "मैं", "mr": "मी"},
        "cue": "Point index finger calmly to the center of your own chest.",
    },
    "YOU": {
        "category": "pronoun",
        "icon": "🫵",
        "labels": {"en": "You", "hi": "आप / तुम", "mr": "तुम्ही"},
        "cue": "Point index finger calmly toward the person you are addressing.",
    },
    "NEED": {
        "category": "basic",
        "icon": "📌",
        "labels": {"en": "Need", "hi": "चाहिए", "mr": "हवे आहे"},
        "cue": "Curve index finger into a hook and move downward firmly twice.",
    },
    "GOOD": {
        "category": "basic",
        "icon": "👍",
        "labels": {"en": "Good", "hi": "अच्छा", "mr": "चांगले"},
        "cue": "Hold right hand up with thumb raised clearly upward.",
    },
    "NAME": {
        "category": "basic",
        "icon": "🪪",
        "labels": {"en": "Name", "hi": "नाम", "mr": "नाव"},
        "cue": "Tap two extended fingers of right hand onto two extended fingers of left hand.",
    },
}

# Multi-word phrases checked before single tokens
PHRASE_SYNONYMS: dict[str, str] = {
    "thank you": "THANK_YOU",
    "thanks a lot": "THANK_YOU",
    "excuse me": "PLEASE",
    "i am": "I",
    "my name": "I NAME",
    "माझे नाव": "I NAME",
    "मेरा नाम": "I NAME",
}

# Offline multilingual synonym map (English, Hindi, Marathi, Hinglish, Minglish)
WORD_SYNONYMS: dict[str, str] = {
    "hello": "HELLO",
    "hi": "HELLO",
    "namaste": "HELLO",
    "namaskar": "HELLO",
    "नमस्ते": "HELLO",
    "नमस्कार": "HELLO",
    "thanks": "THANK_YOU",
    "thank": "THANK_YOU",
    "धन्यवाद": "THANK_YOU",
    "आभारी": "THANK_YOU",
    "please": "PLEASE",
    "कृपया": "PLEASE",
    "sorry": "SORRY",
    "माफ": "SORRY",
    "माफ़": "SORRY",
    "yes": "YES",
    "haan": "YES",
    "ho": "YES",
    "हाँ": "YES",
    "हां": "YES",
    "हो": "YES",
    "होय": "YES",
    "no": "NO",
    "nahi": "NO",
    "नहीं": "NO",
    "नाही": "NO",
    "help": "HELP",
    "madad": "HELP",
    "madat": "HELP",
    "मदद": "HELP",
    "मदत": "HELP",
    "emergency": "EMERGENCY",
    "sos": "EMERGENCY",
    "आपातकाल": "EMERGENCY",
    "आपातकालीन": "EMERGENCY",
    "आपत्कालीन": "EMERGENCY",
    "water": "WATER",
    "pani": "WATER",
    "paani": "WATER",
    "पानी": "WATER",
    "पाणी": "WATER",
    "food": "FOOD",
    "khana": "FOOD",
    "jevan": "FOOD",
    "खाना": "FOOD",
    "जेवण": "FOOD",
    "medicine": "MEDICINE",
    "dawai": "MEDICINE",
    "aushadh": "MEDICINE",
    "दवा": "MEDICINE",
    "दवाई": "MEDICINE",
    "औषध": "MEDICINE",
    "doctor": "DOCTOR",
    "डॉक्टर": "DOCTOR",
    "hospital": "HOSPITAL",
    "अस्पताल": "HOSPITAL",
    "रुग्णालय": "HOSPITAL",
    "pain": "PAIN",
    "dard": "PAIN",
    "दर्द": "PAIN",
    "दुखणे": "PAIN",
    "वेदना": "PAIN",
    "stop": "STOP",
    "रुको": "STOP",
    "रुकें": "STOP",
    "थांब": "STOP",
    "wait": "WAIT",
    "थांबा": "WAIT",
    "इंतजार": "WAIT",
    "इंतज़ार": "WAIT",
    "call": "CALL",
    "phone": "CALL",
    "कॉल": "CALL",
    "फोन": "CALL",
    "family": "FAMILY",
    "परिवार": "FAMILY",
    "कुटुंब": "FAMILY",
    "home": "HOME",
    "house": "HOME",
    "घर": "HOME",
    "money": "MONEY",
    "rupees": "MONEY",
    "पैसे": "MONEY",
    "पैसा": "MONEY",
    "where": "WHERE",
    "kahan": "WHERE",
    "kuthe": "WHERE",
    "कहाँ": "WHERE",
    "कहां": "WHERE",
    "कुठे": "WHERE",
    "what": "WHAT",
    "kya": "WHAT",
    "kay": "WHAT",
    "क्या": "WHAT",
    "काय": "WHAT",
    "who": "WHO",
    "kaun": "WHO",
    "kon": "WHO",
    "कौन": "WHO",
    "कोण": "WHO",
    "i": "I",
    "me": "I",
    "my": "I",
    "मैं": "I",
    "मुझे": "I",
    "मी": "I",
    "मला": "I",
    "you": "YOU",
    "your": "YOU",
    "आप": "YOU",
    "तुम": "YOU",
    "तुम्ही": "YOU",
    "need": "NEED",
    "want": "NEED",
    "चाहिए": "NEED",
    "हवे": "NEED",
    "पाहिजे": "NEED",
    "good": "GOOD",
    "fine": "GOOD",
    "अच्छा": "GOOD",
    "चांगले": "GOOD",
    "name": "NAME",
    "naam": "NAME",
    "नाम": "NAME",
    "नाव": "NAME",
}

# Filler words dropped in ISL grammar
STOP_WORDS = {
    "a", "an", "the", "is", "am", "are", "was", "were",
    "to", "of", "in", "for", "on", "at", "do", "does",
    "है", "हैं", "हूँ", "हूं", "आहे", "आहेत", "का", "की", "के",
}


def _fallback_text_to_gloss(text: str) -> list[str]:
    """Offline multilingual normalizer converting EN/HI/MR text into ISL gloss tokens."""
    cleaned = text.strip().lower()
    cleaned = re.sub(r"[?!.,;:\"'()\[\]]+", " ", cleaned)

    for phrase, replacement in PHRASE_SYNONYMS.items():
        if phrase in cleaned:
            cleaned = cleaned.replace(phrase, f" {replacement} ")

    raw_tokens = [tok for tok in cleaned.split() if tok]
    glosses: list[str] = []

    for tok in raw_tokens:
        upper_tok = tok.upper()
        if upper_tok in ISL_LEXICON:
            glosses.append(upper_tok)
            continue
        if tok in STOP_WORDS:
            continue
        mapped = WORD_SYNONYMS.get(tok)
        if mapped:
            glosses.append(mapped)
        else:
            # Keep alphanumeric ASCII words for fingerspelling fallback
            ascii_word = "".join(ch for ch in upper_tok if ch.isascii() and ch.isalnum())
            if ascii_word:
                glosses.append(ascii_word)

    # Basic ISL SOV nudge: move NEED to the end if followed by an object (e.g., I NEED WATER -> I WATER NEED)
    if "NEED" in glosses and glosses[-1] != "NEED":
        glosses = [g for g in glosses if g != "NEED"] + ["NEED"]

    return glosses


def _run_gemini_isl_gloss(text: str) -> list[str]:
    lexicon_keys = ", ".join(sorted(ISL_LEXICON.keys()))
    client = genai.Client(api_key=settings.GEMINI_API_KEY.strip())
    prompt = (
        "Convert the user's message (which may be in English, Hindi, Marathi, Hinglish, or Minglish) "
        "into an ordered list of Indian Sign Language (ISL) gloss tokens following Subject-Object-Verb (SOV) order. "
        "Drop filler words like 'is', 'am', 'are', 'the', 'a'. "
        f"Whenever the meaning matches, use the EXACT token from this verified ISL lexicon: [{lexicon_keys}]. "
        "For proper nouns or words not in the list, output the simple UPPERCASE English/Latin word (no punctuation) "
        "so it can be fingerspelled. "
        f"\nUser text: {text}"
    )
    response = client.models.generate_content(
        model=settings.GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=GeminiISLGlossResult,
            temperature=0.1,
        ),
    )
    parsed = GeminiISLGlossResult.model_validate_json(response.text)
    cleaned_tokens: list[str] = []
    for tok in parsed.gloss_tokens:
        norm = re.sub(r"[^A-Za-z0-9_]+", "", tok.strip().upper())
        if norm:
            cleaned_tokens.append(norm)
    return cleaned_tokens


def convert_text_to_isl_gloss(text: str) -> tuple[list[str], str]:
    """
    Returns (gloss_tokens, engine_name).
    Uses Gemini Structured Outputs when GEMINI_API_KEY is configured,
    falling back gracefully to the offline multilingual lexicon mapper.
    """
    api_key = settings.GEMINI_API_KEY.strip()
    if not api_key or api_key.startswith("your_"):
        return _fallback_text_to_gloss(text), "fallback_lexicon"

    try:
        tokens = _run_gemini_isl_gloss(text)
        if tokens:
            return tokens, "gemini_gloss"
        return _fallback_text_to_gloss(text), "fallback_lexicon"
    except Exception as exc:
        logger.warning("Gemini ISL glossing failed, using fallback: %s", type(exc).__name__)
        return _fallback_text_to_gloss(text), "fallback_lexicon"


def build_isl_sign_steps(gloss_tokens: list[str], ui_language: str = "en") -> tuple[list[dict], float]:
    """
    Maps gloss tokens to verified ISL lexicon entries with automatic fingerspelling fallback.
    Returns (steps_list, lexicon_coverage_percent).
    """
    lang = ui_language if ui_language in {"en", "hi", "mr"} else "en"
    steps: list[dict] = []
    matched_tokens = 0

    for token in gloss_tokens:
        if token in ISL_LEXICON:
            entry = ISL_LEXICON[token]
            matched_tokens += 1
            steps.append(
                {
                    "gloss": token,
                    "display_label": entry["labels"].get(lang, entry["labels"]["en"]),
                    "sign_type": "lexicon",
                    "category": entry["category"],
                    "hand_cue": entry["cue"],
                    "icon": entry["icon"],
                }
            )
        else:
            # Deterministic fingerspelling fallback for out-of-vocabulary words / names
            letters = [ch for ch in token if ch.isascii() and ch.isalnum()][:15]
            for ch in letters:
                steps.append(
                    {
                        "gloss": ch,
                        "display_label": ch,
                        "sign_type": "fingerspell",
                        "category": "fingerspell",
                        "hand_cue": f"Fingerspell ISL character '{ch}'.",
                        "icon": "🤟",
                    }
                )

    coverage = (
        round((matched_tokens / len(gloss_tokens)) * 100.0, 2)
        if gloss_tokens
        else 0.0
    )
    return steps, coverage