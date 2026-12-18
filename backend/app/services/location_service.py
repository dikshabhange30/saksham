import logging
import math
import httpx
from app.schemas.emergency import NearbyPlaceItem, NearbyPlacesResponse

logger = logging.getLogger(__name__)

OVERPASS_API_URL = "https://overpass-api.de/api/interpreter"
ALLOWED_PLACE_TYPES = {"hospital", "pharmacy", "police"}


def haversine_distance_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> int:
    """Computes straight-line distance in meters between two GPS coordinates."""
    earth_radius_m = 6_371_000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return int(round(earth_radius_m * c))


def _query_overpass_places(
    latitude: float,
    longitude: float,
    place_type: str,
    radius_m: int,
) -> list[dict]:
    query = (
        f"[out:json][timeout:8];"
        f"("
        f'node["amenity"="{place_type}"](around:{radius_m},{latitude},{longitude});'
        f'way["amenity"="{place_type}"](around:{radius_m},{latitude},{longitude});'
        f");"
        f"out center 15;"
    )
    with httpx.Client(timeout=9.0) as client:
        response = client.post(
            OVERPASS_API_URL,
            data={"data": query},
            headers={"User-Agent": "SAKSHAM-Assistive-App/1.0"},
        )
        response.raise_for_status()
        return response.json().get("elements", [])


def find_nearby_help(
    latitude: float,
    longitude: float,
    place_type: str = "hospital",
    radius_m: int = 3000,
) -> NearbyPlacesResponse:
    fallback_maps_url = (
        f"https://www.google.com/maps/search/?api=1&query={place_type}+near+{latitude},{longitude}"
    )

    try:
        raw_elements = _query_overpass_places(latitude, longitude, place_type, radius_m)
        items: list[NearbyPlaceItem] = []

        for elem in raw_elements:
            tags = elem.get("tags", {})
            p_lat = elem.get("lat") or elem.get("center", {}).get("lat")
            p_lon = elem.get("lon") or elem.get("center", {}).get("lon")
            if p_lat is None or p_lon is None:
                continue

            name = tags.get("name") or f"Nearby {place_type.title()}"
            addr_parts = [
                tags.get("addr:street", ""),
                tags.get("addr:suburb", ""),
                tags.get("addr:city", ""),
            ]
            address = ", ".join(part for part in addr_parts if part) or "Address not listed"
            phone = tags.get("phone") or tags.get("contact:phone") or ""
            dist_m = haversine_distance_meters(latitude, longitude, float(p_lat), float(p_lon))

            items.append(
                NearbyPlaceItem(
                    name=name,
                    place_type=place_type,
                    distance_meters=dist_m,
                    latitude=float(p_lat),
                    longitude=float(p_lon),
                    address=address,
                    phone=phone,
                    maps_url=f"https://www.google.com/maps/search/?api=1&query={p_lat},{p_lon}",
                )
            )

        items.sort(key=lambda item: item.distance_meters)
        top_places = items[:8]

        note = (
            f"Showing {len(top_places)} nearby {place_type}(s) from OpenStreetMap."
            if top_places
            else f"No {place_type} entries found in OpenStreetMap within {radius_m}m. Use the Maps button below for broader search."
        )
        return NearbyPlacesResponse(
            place_type=place_type,
            places=top_places,
            source="openstreetmap",
            fallback_maps_url=fallback_maps_url,
            note=note,
        )
    except Exception as exc:
        logger.warning("Overpass nearby search failed (%s), returning Maps fallback.", type(exc).__name__)
        return NearbyPlacesResponse(
            place_type=place_type,
            places=[],
            source="fallback",
            fallback_maps_url=fallback_maps_url,
            note="Live map directory is temporarily unreachable. Tap Open in Google Maps for immediate directions.",
        )