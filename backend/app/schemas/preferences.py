from typing import Literal, Optional
from pydantic import BaseModel


class PreferencesResponse(BaseModel):
    ui_language: str
    spoken_language: str
    font_size: str
    button_size: str
    high_contrast: bool
    simplified_mode: bool
    read_aloud: bool

    model_config = {"from_attributes": True}


class PreferencesUpdate(BaseModel):
    ui_language: Optional[Literal["en", "hi", "mr"]] = None
    spoken_language: Optional[Literal["en", "hi", "mr"]] = None
    font_size: Optional[Literal["normal", "large", "extra_large"]] = None
    button_size: Optional[Literal["normal", "large"]] = None
    high_contrast: Optional[bool] = None
    simplified_mode: Optional[bool] = None
    read_aloud: Optional[bool] = None