import re
from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator


class EmergencyContactCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    phone: str = Field(..., min_length=7, max_length=20)
    relationship_label: Optional[str] = Field(default=None, max_length=50)
    is_primary: bool = False

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        cleaned = " ".join(value.strip().split())
        if len(cleaned) < 2:
            raise ValueError("Contact name must be at least 2 characters.")
        return cleaned

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        cleaned = value.strip()
        if not re.fullmatch(r"\+?[0-9][0-9\s\-]{5,18}[0-9]", cleaned):
            raise ValueError("Enter a valid phone number (digits, spaces, hyphens, optional leading +).")
        return cleaned


class EmergencyContactResponse(BaseModel):
    id: int
    name: str
    phone: str
    relationship_label: Optional[str] = None
    is_primary: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class IndiaHelpline(BaseModel):
    label: str
    number: str


class SOSTriggerRequest(BaseModel):
    confirmed: bool = Field(
        ...,
        description="Must be true to confirm intentional Emergency SOS activation.",
    )
    latitude: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(default=None, ge=-180.0, le=180.0)
    note: Optional[str] = Field(default=None, max_length=250)


class SOSTriggerResponse(BaseModel):
    alert_id: int
    status: str
    triggered_at: datetime
    message_preview: str
    maps_link: Optional[str] = None
    contacts_count: int
    contacts: list[EmergencyContactResponse]
    india_helplines: list[IndiaHelpline]
    language: str
    delivery_note: str


class SOSLogResponse(BaseModel):
    id: int
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    message: str
    contacts_notified_count: int
    status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class NearbyPlaceItem(BaseModel):
    name: str
    place_type: Literal["hospital", "pharmacy", "police"]
    distance_meters: int
    latitude: float
    longitude: float
    address: str
    phone: str
    maps_url: str


class NearbyPlacesResponse(BaseModel):
    place_type: Literal["hospital", "pharmacy", "police"]
    places: list[NearbyPlaceItem]
    source: str  # "openstreetmap" or "fallback"
    fallback_maps_url: str
    note: str