from sqlalchemy.orm import Session
from app.ai.intent_service import detect_intent
from app.models.user import User, UserPreferences
from app.schemas.assistant import (
    AssistantCommandResponse,
    IntentExtraction,
    IntentType,
)
from app.schemas.preferences import PreferencesResponse

ALLOWED_LANGUAGES = {"en", "hi", "mr"}
ALLOWED_FONT_SIZES = {"normal", "large", "extra_large"}


def _handle_change_language(
    extracted: IntentExtraction, prefs: UserPreferences, db: Session, engine: str
) -> AssistantCommandResponse:
    if extracted.target_language in ALLOWED_LANGUAGES:
        prefs.ui_language = extracted.target_language
        db.commit()
        db.refresh(prefs)
        return AssistantCommandResponse(
            intent=extracted.intent,
            action="PREFERENCES_UPDATED",
            reply_text=extracted.reply_text,
            updated_preferences=PreferencesResponse.model_validate(prefs),
            engine=engine,
        )
    return AssistantCommandResponse(
        intent=IntentType.UNKNOWN,
        action="RESPOND",
        reply_text="Supported languages are English, Hindi, and Marathi.",
        engine=engine,
    )


def _handle_change_text_size(
    extracted: IntentExtraction, prefs: UserPreferences, db: Session, engine: str
) -> AssistantCommandResponse:
    size = extracted.target_font_size if extracted.target_font_size in ALLOWED_FONT_SIZES else "extra_large"
    prefs.font_size = size
    db.commit()
    db.refresh(prefs)
    return AssistantCommandResponse(
        intent=extracted.intent,
        action="PREFERENCES_UPDATED",
        reply_text=extracted.reply_text,
        updated_preferences=PreferencesResponse.model_validate(prefs),
        engine=engine,
    )


def _handle_toggle_high_contrast(
    extracted: IntentExtraction, prefs: UserPreferences, db: Session, engine: str
) -> AssistantCommandResponse:
    prefs.high_contrast = True if extracted.toggle_value is None else extracted.toggle_value
    db.commit()
    db.refresh(prefs)
    return AssistantCommandResponse(
        intent=extracted.intent,
        action="PREFERENCES_UPDATED",
        reply_text=extracted.reply_text,
        updated_preferences=PreferencesResponse.model_validate(prefs),
        engine=engine,
    )


def _handle_toggle_read_aloud(
    extracted: IntentExtraction, prefs: UserPreferences, db: Session, engine: str
) -> AssistantCommandResponse:
    prefs.read_aloud = True if extracted.toggle_value is None else extracted.toggle_value
    db.commit()
    db.refresh(prefs)
    return AssistantCommandResponse(
        intent=extracted.intent,
        action="PREFERENCES_UPDATED",
        reply_text=extracted.reply_text,
        updated_preferences=PreferencesResponse.model_validate(prefs),
        engine=engine,
    )


def _make_navigation_handler(route: str):
    def _handler(
        extracted: IntentExtraction, prefs: UserPreferences, db: Session, engine: str
    ) -> AssistantCommandResponse:
        return AssistantCommandResponse(
            intent=extracted.intent,
            action="NAVIGATE",
            reply_text=extracted.reply_text,
            target_route=route,
            engine=engine,
        )
    return _handler


# ALLOW-LISTED COMMAND ROUTER: Only functions listed here can ever execute
INTENT_ROUTER = {
    IntentType.CHANGE_LANGUAGE: _handle_change_language,
    IntentType.CHANGE_TEXT_SIZE: _handle_change_text_size,
    IntentType.TOGGLE_HIGH_CONTRAST: _handle_toggle_high_contrast,
    IntentType.TOGGLE_READ_ALOUD: _handle_toggle_read_aloud,
    IntentType.READ_DOCUMENT: _make_navigation_handler("/visual"),
    IntentType.DESCRIBE_SCENE: _make_navigation_handler("/visual"),
    IntentType.RECOGNIZE_CURRENCY: _make_navigation_handler("/visual"),
    IntentType.SPEECH_TO_TEXT: _make_navigation_handler("/communication"),
    IntentType.TEXT_TO_SPEECH: _make_navigation_handler("/communication"),
    IntentType.SPEECH_TO_SIGN: _make_navigation_handler("/communication"),
    IntentType.FIND_NEARBY_PLACE: _make_navigation_handler("/emergency"),
    IntentType.EMERGENCY_SOS: _make_navigation_handler("/emergency"),
    IntentType.CREATE_REMINDER: _make_navigation_handler("/reminders"),
}


def process_assistant_command(
    text: str, current_user: User, db: Session
) -> AssistantCommandResponse:
    # 1. Normalize input
    normalized_text = " ".join(text.strip().split())

    # 2. Load user's saved preferences (ownership enforced via current_user.id)
    prefs = (
        db.query(UserPreferences)
        .filter(UserPreferences.user_id == current_user.id)
        .first()
    )
    if not prefs:
        prefs = UserPreferences(user_id=current_user.id)
        db.add(prefs)
        db.commit()
        db.refresh(prefs)

    # 3. Detect intent via AI service (with automatic fallback)
    extracted, engine = detect_intent(normalized_text, ui_language=prefs.ui_language)

    # 4. Route strictly through the allow-list
    handler = INTENT_ROUTER.get(extracted.intent)
    if handler:
        return handler(extracted, prefs, db, engine)

    return AssistantCommandResponse(
        intent=extracted.intent,
        action="RESPOND",
        reply_text=extracted.reply_text,
        engine=engine,
    )