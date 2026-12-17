import io
from fastapi import HTTPException, status
from PIL import Image, ImageOps, UnidentifiedImageError

MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB limit
MAX_DIMENSION_PX = 1280
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}


def validate_and_prepare_image(raw_bytes: bytes) -> tuple[bytes, str]:
    """
    Validates raw uploaded image bytes in memory (never writes to disk):
    1. Rejects empty files or files larger than 5 MB.
    2. Verifies real image content (not just a renamed file extension).
    3. Fixes mobile camera rotation and strips EXIF metadata for privacy.
    4. Scales down huge photos for low-latency AI processing.
    """
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )

    if len(raw_bytes) > MAX_IMAGE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image size exceeds the 5 MB maximum limit.",
        )

    try:
        # First pass: verify image integrity
        with Image.open(io.BytesIO(raw_bytes)) as probe:
            img_format = (probe.format or "").upper()
            probe.verify()

        if img_format not in ALLOWED_FORMATS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported image format. Please upload a JPEG, PNG, or WEBP image.",
            )

        # Second pass: load pixels, fix EXIF orientation, resize, and re-encode cleanly
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img = ImageOps.exif_transpose(img)
            img = img.convert("RGB")
            img.thumbnail((MAX_DIMENSION_PX, MAX_DIMENSION_PX))

            output_buffer = io.BytesIO()
            img.save(output_buffer, format="JPEG", quality=85)
            return output_buffer.getvalue(), "image/jpeg"

    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted image file.",
        )