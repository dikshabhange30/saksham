from typing import Literal
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from app.core.dependencies import get_current_user
from app.db.database import get_db
from app.models.user import User
from app.schemas.emergency import (
    EmergencyContactCreate,
    EmergencyContactResponse,
    NearbyPlacesResponse,
    SOSLogResponse,
    SOSTriggerRequest,
    SOSTriggerResponse,
)
from app.services.emergency_service import (
    create_emergency_contact,
    delete_emergency_contact,
    list_emergency_contacts,
    list_sos_history,
    trigger_sos_alert,
)
from app.services.location_service import find_nearby_help

router = APIRouter(prefix="/api/v1/emergency", tags=["Emergency SOS & Nearby Help"])


@router.get("/contacts", response_model=list[EmergencyContactResponse])
def get_contacts(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return list_emergency_contacts(current_user=current_user, db=db)


@router.post(
    "/contacts",
    response_model=EmergencyContactResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_contact(
    payload: EmergencyContactCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return create_emergency_contact(payload=payload, current_user=current_user, db=db)


@router.delete("/contacts/{contact_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_contact(
    contact_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    delete_emergency_contact(contact_id=contact_id, current_user=current_user, db=db)
    return None


@router.post(
    "/sos",
    response_model=SOSTriggerResponse,
    status_code=status.HTTP_201_CREATED,
)
def activate_sos(
    payload: SOSTriggerRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return trigger_sos_alert(payload=payload, current_user=current_user, db=db)


@router.get("/sos/history", response_model=list[SOSLogResponse])
def get_sos_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return list_sos_history(current_user=current_user, db=db)


@router.get("/nearby", response_model=NearbyPlacesResponse)
def get_nearby_places(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lng: float = Query(..., ge=-180.0, le=180.0),
    place_type: Literal["hospital", "pharmacy", "police"] = Query(default="hospital"),
    radius_m: int = Query(default=3000, ge=500, le=10000),
    current_user: User = Depends(get_current_user),
):
    return find_nearby_help(
        latitude=lat,
        longitude=lng,
        place_type=place_type,
        radius_m=radius_m,
    )