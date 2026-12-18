from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.models.emergency import EmergencyContact, SOSAlertLog
from app.models.user import User, UserPreferences
from app.schemas.emergency import (
    EmergencyContactCreate,
    EmergencyContactResponse,
    IndiaHelpline,
    SOSLogResponse,
    SOSTriggerRequest,
    SOSTriggerResponse,
)

MAX_CONTACTS_PER_USER = 5

INDIA_HELPLINES = {
    "en": [
        IndiaHelpline(label="National Emergency (All-in-One)", number="112"),
        IndiaHelpline(label="Ambulance", number="108"),
        IndiaHelpline(label="Police", number="100"),
    ],
    "hi": [
        IndiaHelpline(label="राष्ट्रीय आपातकालीन सेवा", number="112"),
        IndiaHelpline(label="एम्बुलेंस", number="108"),
        IndiaHelpline(label="पुलिस", number="100"),
    ],
    "mr": [
        IndiaHelpline(label="राष्ट्रीय आपत्कालीन सेवा", number="112"),
        IndiaHelpline(label="रुग्णवाहिका (अ‍ॅम्ब्युलन्स)", number="108"),
        IndiaHelpline(label="पोलीस", number="100"),
    ],
}

DELIVERY_NOTES = {
    "en": "SOS alert logged safely. Tap Call or Send SMS below to alert your contacts or dial 112 immediately.",
    "hi": "SOS अलर्ट सुरक्षित रूप से दर्ज हो गया है। अपने संपर्कों को सूचित करने या तुरंत 112 डायल करने के लिए नीचे टैप करें।",
    "mr": "SOS अलर्ट सुरक्षितपणे नोंदवला गेला आहे. तुमच्या संपर्कांना कळवण्यासाठी किंवा त्वरित 112 डायल करण्यासाठी खाली टॅप करा.",
}


def _get_user_language(current_user: User, db: Session) -> str:
    prefs = (
        db.query(UserPreferences)
        .filter(UserPreferences.user_id == current_user.id)
        .first()
    )
    if prefs and prefs.ui_language in {"en", "hi", "mr"}:
        return prefs.ui_language
    return "en"


def _build_sos_message(
    user_name: str,
    lang: str,
    maps_link: str | None,
    note: str | None,
) -> str:
    if lang == "hi":
        base = f"आपातकालीन मदद! {user_name} को SAKSHAM ऐप के माध्यम से तुरंत सहायता की आवश्यकता है।"
    elif lang == "mr":
        base = f"आपत्कालीन मदत! {user_name} यांना SAKSHAM अ‍ॅपद्वारे त्वरित मदतीची गरज आहे."
    else:
        base = f"EMERGENCY SOS! {user_name} needs urgent assistance via SAKSHAM."

    if note and note.strip():
        base = f"{base} ({note.strip()})"
    if maps_link:
        base = f"{base} Location: {maps_link}"
    return base[:350]


def list_emergency_contacts(current_user: User, db: Session) -> list[EmergencyContactResponse]:
    contacts = (
        db.query(EmergencyContact)
        .filter(EmergencyContact.user_id == current_user.id)
        .order_by(EmergencyContact.is_primary.desc(), EmergencyContact.created_at.asc())
        .all()
    )
    return [EmergencyContactResponse.model_validate(c) for c in contacts]


def create_emergency_contact(
    payload: EmergencyContactCreate,
    current_user: User,
    db: Session,
) -> EmergencyContactResponse:
    existing_count = (
        db.query(EmergencyContact)
        .filter(EmergencyContact.user_id == current_user.id)
        .count()
    )
    if existing_count >= MAX_CONTACTS_PER_USER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"You can save at most {MAX_CONTACTS_PER_USER} trusted emergency contacts.",
        )

    # If marked primary, demote any previous primary contact owned by this user
    if payload.is_primary:
        db.query(EmergencyContact).filter(
            EmergencyContact.user_id == current_user.id,
            EmergencyContact.is_primary.is_(True),
        ).update({"is_primary": False})

    contact = EmergencyContact(
        user_id=current_user.id,
        name=payload.name,
        phone=payload.phone,
        relationship_label=payload.relationship_label.strip() if payload.relationship_label else None,
        is_primary=payload.is_primary or (existing_count == 0),
    )
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return EmergencyContactResponse.model_validate(contact)


def delete_emergency_contact(contact_id: int, current_user: User, db: Session) -> None:
    contact = (
        db.query(EmergencyContact)
        .filter(
            EmergencyContact.id == contact_id,
            EmergencyContact.user_id == current_user.id,
        )
        .first()
    )
    if not contact:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Emergency contact not found.",
        )
    db.delete(contact)
    db.commit()


def trigger_sos_alert(
    payload: SOSTriggerRequest,
    current_user: User,
    db: Session,
) -> SOSTriggerResponse:
    if not payload.confirmed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit user confirmation is required before triggering Emergency SOS.",
        )

    lang = _get_user_language(current_user, db)
    contacts = list_emergency_contacts(current_user, db)

    maps_link = None
    if payload.latitude is not None and payload.longitude is not None:
        maps_link = f"https://www.google.com/maps?q={payload.latitude},{payload.longitude}"

    message_text = _build_sos_message(
        user_name=current_user.full_name,
        lang=lang,
        maps_link=maps_link,
        note=payload.note,
    )

    log_entry = SOSAlertLog(
        user_id=current_user.id,
        latitude=payload.latitude,
        longitude=payload.longitude,
        message=message_text,
        contacts_notified_count=len(contacts),
        status="triggered",
    )
    db.add(log_entry)
    db.commit()
    db.refresh(log_entry)

    return SOSTriggerResponse(
        alert_id=log_entry.id,
        status=log_entry.status,
        triggered_at=log_entry.created_at,
        message_preview=message_text,
        maps_link=maps_link,
        contacts_count=len(contacts),
        contacts=contacts,
        india_helplines=INDIA_HELPLINES[lang],
        language=lang,
        delivery_note=DELIVERY_NOTES[lang],
    )


def list_sos_history(current_user: User, db: Session) -> list[SOSLogResponse]:
    logs = (
        db.query(SOSAlertLog)
        .filter(SOSAlertLog.user_id == current_user.id)
        .order_by(SOSAlertLog.created_at.desc())
        .limit(10)
        .all()
    )
    return [SOSLogResponse.model_validate(item) for item in logs]