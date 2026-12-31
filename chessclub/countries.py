# -*- coding: utf-8 -*-
"""Countries auxiliary table (code, name, flag SVG) and stock chess avatars."""

from __future__ import annotations

import base64
import re
from typing import Any

from oxi.model import Field, OxiModel

DEFAULT_COUNTRY_CODE = "INT"
DEFAULT_ELO = 1600
DEFAULT_AVATAR = "stock:knight-white"
MAX_CUSTOM_AVATAR_LEN = 48_000  # ~35 KB binary after base64

_DATA_IMAGE_RE = re.compile(r"^data:image/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$")


def _svg_wrap(body: str) -> str:
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20" '
        'class="country-flag-svg" role="img" aria-hidden="true">'
        f"{body}</svg>"
    )


# Compact, self-contained 3:2 SVG flags (always starting with INT / International)
SEED_COUNTRIES: list[tuple[str, str, str]] = [
    (
        "INT",
        "International",
        _svg_wrap(
            '<rect width="30" height="20" fill="#163f2a"/>'
            '<circle cx="15" cy="10" r="6.8" fill="none" stroke="#d4af37" stroke-width="1.3"/>'
            '<ellipse cx="15" cy="10" rx="3.4" ry="6.8" fill="none" stroke="#d4af37" stroke-width="1"/>'
            '<line x1="8.2" y1="10" x2="21.8" y2="10" stroke="#d4af37" stroke-width="1"/>'
            '<path d="M9.4 6.6 Q15 8.1 20.6 6.6 M9.4 13.4 Q15 11.9 20.6 13.4" '
            'fill="none" stroke="#d4af37" stroke-width="0.9"/>'
        ),
    ),
    (
        "AR",
        "Argentina",
        _svg_wrap(
            '<rect width="30" height="20" fill="#74acdf"/>'
            '<rect y="6.67" width="30" height="6.66" fill="#fff"/>'
            '<circle cx="15" cy="10" r="2.1" fill="#f6b40e" stroke="#85340a" stroke-width="0.4"/>'
        ),
    ),
    (
        "AM",
        "Armenia",
        _svg_wrap(
            '<rect width="30" height="6.67" fill="#d90012"/>'
            '<rect y="6.67" width="30" height="6.67" fill="#0033a0"/>'
            '<rect y="13.33" width="30" height="6.67" fill="#f2a800"/>'
        ),
    ),
    (
        "AU",
        "Australia",
        _svg_wrap(
            '<rect width="30" height="20" fill="#012169"/>'
            '<path d="M0 0 L14 9 M14 0 L0 9" stroke="#fff" stroke-width="2"/>'
            '<path d="M0 0 L14 9 M14 0 L0 9" stroke="#c8102e" stroke-width="0.9"/>'
            '<path d="M7 0 V9 M0 4.5 H14" stroke="#fff" stroke-width="2.6"/>'
            '<path d="M7 0 V9 M0 4.5 H14" stroke="#c8102e" stroke-width="1.4"/>'
            '<circle cx="7" cy="14.5" r="1.5" fill="#fff"/>'
            '<circle cx="22" cy="5.5" r="1.1" fill="#fff"/>'
            '<circle cx="25.5" cy="9" r="1" fill="#fff"/>'
            '<circle cx="22" cy="13.5" r="1.1" fill="#fff"/>'
            '<circle cx="19" cy="10" r="0.9" fill="#fff"/>'
        ),
    ),
    (
        "AT",
        "Austria",
        _svg_wrap(
            '<rect width="30" height="20" fill="#ed2939"/>'
            '<rect y="6.67" width="30" height="6.66" fill="#fff"/>'
        ),
    ),
    (
        "AZ",
        "Azerbaijan",
        _svg_wrap(
            '<rect width="30" height="6.67" fill="#00b5e2"/>'
            '<rect y="6.67" width="30" height="6.67" fill="#ef3340"/>'
            '<rect y="13.33" width="30" height="6.67" fill="#509e2f"/>'
            '<circle cx="14.2" cy="10" r="2.2" fill="#fff"/>'
            '<circle cx="14.9" cy="10" r="1.75" fill="#ef3340"/>'
            '<circle cx="16.8" cy="10" r="0.85" fill="#fff"/>'
        ),
    ),
    (
        "BE",
        "Belgium",
        _svg_wrap(
            '<rect width="10" height="20" fill="#000"/>'
            '<rect x="10" width="10" height="20" fill="#fae042"/>'
            '<rect x="20" width="10" height="20" fill="#ed2939"/>'
        ),
    ),
    (
        "BR",
        "Brazil",
        _svg_wrap(
            '<rect width="30" height="20" fill="#009c3b"/>'
            '<polygon points="15,2.5 27,10 15,17.5 3,10" fill="#ffdf00"/>'
            '<circle cx="15" cy="10" r="4.2" fill="#002776"/>'
            '<path d="M11.1 9.5 Q15 8 18.9 10.6" fill="none" stroke="#fff" stroke-width="0.9"/>'
        ),
    ),
    (
        "CA",
        "Canada",
        _svg_wrap(
            '<rect width="30" height="20" fill="#fff"/>'
            '<rect width="7.5" height="20" fill="#ff0000"/>'
            '<rect x="22.5" width="7.5" height="20" fill="#ff0000"/>'
            '<polygon points="15,4.2 16.4,8.2 19.2,7.3 17.8,10.5 19.5,11.6 16.3,12.2 15.6,15.5 14.4,15.5 13.7,12.2 10.5,11.6 12.2,10.5 10.8,7.3 13.6,8.2" fill="#ff0000"/>'
        ),
    ),
    (
        "CL",
        "Chile",
        _svg_wrap(
            '<rect width="30" height="10" fill="#fff"/>'
            '<rect y="10" width="30" height="10" fill="#d52b1e"/>'
            '<rect width="10" height="10" fill="#0039a6"/>'
            '<circle cx="5" cy="5" r="2" fill="#fff"/>'
        ),
    ),
    (
        "CN",
        "China",
        _svg_wrap(
            '<rect width="30" height="20" fill="#de2910"/>'
            '<circle cx="6.2" cy="5.8" r="2.2" fill="#ffde00"/>'
            '<circle cx="10.6" cy="3.1" r="0.7" fill="#ffde00"/>'
            '<circle cx="12.2" cy="5.2" r="0.7" fill="#ffde00"/>'
            '<circle cx="12.1" cy="7.9" r="0.7" fill="#ffde00"/>'
            '<circle cx="10.4" cy="9.8" r="0.7" fill="#ffde00"/>'
        ),
    ),
    (
        "CO",
        "Colombia",
        _svg_wrap(
            '<rect width="30" height="10" fill="#fcd116"/>'
            '<rect y="10" width="30" height="5" fill="#003893"/>'
            '<rect y="15" width="30" height="5" fill="#ce1126"/>'
        ),
    ),
    (
        "CU",
        "Cuba",
        _svg_wrap(
            '<rect width="30" height="20" fill="#002a8f"/>'
            '<rect y="4" width="30" height="4" fill="#fff"/>'
            '<rect y="12" width="30" height="4" fill="#fff"/>'
            '<polygon points="0,0 13.5,10 0,20" fill="#cf142b"/>'
            '<circle cx="4.5" cy="10" r="1.9" fill="#fff"/>'
        ),
    ),
    (
        "CZ",
        "Czechia",
        _svg_wrap(
            '<rect width="30" height="10" fill="#fff"/>'
            '<rect y="10" width="30" height="10" fill="#d7141a"/>'
            '<polygon points="0,0 15,10 0,20" fill="#11457e"/>'
        ),
    ),
    (
        "DE",
        "Germany",
        _svg_wrap(
            '<rect width="30" height="6.67" fill="#000"/>'
            '<rect y="6.67" width="30" height="6.67" fill="#dd0000"/>'
            '<rect y="13.33" width="30" height="6.67" fill="#ffce00"/>'
        ),
    ),
    (
        "ES",
        "Spain",
        _svg_wrap(
            '<rect width="30" height="20" fill="#aa151b"/>'
            '<rect y="5" width="30" height="10" fill="#f1bf00"/>'
            '<rect x="6.5" y="7.4" width="3.2" height="5.2" rx="0.6" fill="#aa151b"/>'
        ),
    ),
    (
        "FR",
        "France",
        _svg_wrap(
            '<rect width="10" height="20" fill="#002395"/>'
            '<rect x="10" width="10" height="20" fill="#fff"/>'
            '<rect x="20" width="10" height="20" fill="#ed2939"/>'
        ),
    ),
    (
        "GB",
        "United Kingdom",
        _svg_wrap(
            '<rect width="30" height="20" fill="#012169"/>'
            '<path d="M0 0 L30 20 M30 0 L0 20" stroke="#fff" stroke-width="4"/>'
            '<path d="M0 0 L30 20 M30 0 L0 20" stroke="#c8102e" stroke-width="1.8"/>'
            '<path d="M15 0 V20 M0 10 H30" stroke="#fff" stroke-width="6"/>'
            '<path d="M15 0 V20 M0 10 H30" stroke="#c8102e" stroke-width="3.4"/>'
        ),
    ),
    (
        "GE",
        "Georgia",
        _svg_wrap(
            '<rect width="30" height="20" fill="#fff"/>'
            '<path d="M15 0 V20 M0 10 H30" stroke="#ff0000" stroke-width="4"/>'
            '<path d="M6.5 3.2 V6.8 M4.7 5 H8.3 M23.5 3.2 V6.8 M21.7 5 H25.3 '
            'M6.5 13.2 V16.8 M4.7 15 H8.3 M23.5 13.2 V16.8 M21.7 15 H25.3" '
            'stroke="#ff0000" stroke-width="1.2"/>'
        ),
    ),
    (
        "HU",
        "Hungary",
        _svg_wrap(
            '<rect width="30" height="6.67" fill="#ce2939"/>'
            '<rect y="6.67" width="30" height="6.67" fill="#fff"/>'
            '<rect y="13.33" width="30" height="6.67" fill="#477050"/>'
        ),
    ),
    (
        "IN",
        "India",
        _svg_wrap(
            '<rect width="30" height="6.67" fill="#ff9933"/>'
            '<rect y="6.67" width="30" height="6.67" fill="#fff"/>'
            '<rect y="13.33" width="30" height="6.67" fill="#138808"/>'
            '<circle cx="15" cy="10" r="2.2" fill="none" stroke="#000080" stroke-width="0.7"/>'
            '<circle cx="15" cy="10" r="0.6" fill="#000080"/>'
        ),
    ),
    (
        "IT",
        "Italy",
        _svg_wrap(
            '<rect width="10" height="20" fill="#009246"/>'
            '<rect x="10" width="10" height="20" fill="#fff"/>'
            '<rect x="20" width="10" height="20" fill="#ce2b37"/>'
        ),
    ),
    (
        "JP",
        "Japan",
        _svg_wrap(
            '<rect width="30" height="20" fill="#fff"/>'
            '<circle cx="15" cy="10" r="5.5" fill="#bc002d"/>'
        ),
    ),
    (
        "MX",
        "Mexico",
        _svg_wrap(
            '<rect width="10" height="20" fill="#006847"/>'
            '<rect x="10" width="10" height="20" fill="#fff"/>'
            '<rect x="20" width="10" height="20" fill="#ce1126"/>'
            '<circle cx="15" cy="10" r="2.2" fill="#8b5a2b"/>'
        ),
    ),
    (
        "NL",
        "Netherlands",
        _svg_wrap(
            '<rect width="30" height="6.67" fill="#ae1c28"/>'
            '<rect y="6.67" width="30" height="6.67" fill="#fff"/>'
            '<rect y="13.33" width="30" height="6.67" fill="#21468b"/>'
        ),
    ),
    (
        "NO",
        "Norway",
        _svg_wrap(
            '<rect width="30" height="20" fill="#ba0c2f"/>'
            '<path d="M10 0 V20 M0 10 H30" stroke="#fff" stroke-width="5"/>'
            '<path d="M10 0 V20 M0 10 H30" stroke="#00205b" stroke-width="2.6"/>'
        ),
    ),
    (
        "PE",
        "Peru",
        _svg_wrap(
            '<rect width="10" height="20" fill="#d91023"/>'
            '<rect x="10" width="10" height="20" fill="#fff"/>'
            '<rect x="20" width="10" height="20" fill="#d91023"/>'
        ),
    ),
    (
        "PL",
        "Poland",
        _svg_wrap(
            '<rect width="30" height="10" fill="#fff"/>'
            '<rect y="10" width="30" height="10" fill="#dc143c"/>'
        ),
    ),
    (
        "PT",
        "Portugal",
        _svg_wrap(
            '<rect width="12" height="20" fill="#006600"/>'
            '<rect x="12" width="18" height="20" fill="#ff0000"/>'
            '<circle cx="12" cy="10" r="3.4" fill="#ff0" stroke="#c8102e" stroke-width="0.9"/>'
        ),
    ),
    (
        "RU",
        "Russia",
        _svg_wrap(
            '<rect width="30" height="6.67" fill="#fff"/>'
            '<rect y="6.67" width="30" height="6.67" fill="#0039a6"/>'
            '<rect y="13.33" width="30" height="6.67" fill="#d52b1e"/>'
        ),
    ),
    (
        "SE",
        "Sweden",
        _svg_wrap(
            '<rect width="30" height="20" fill="#006aa7"/>'
            '<path d="M10 0 V20 M0 10 H30" stroke="#fecc02" stroke-width="3.8"/>'
        ),
    ),
    (
        "UA",
        "Ukraine",
        _svg_wrap(
            '<rect width="30" height="10" fill="#005bbb"/>'
            '<rect y="10" width="30" height="10" fill="#ffd500"/>'
        ),
    ),
    (
        "US",
        "United States",
        _svg_wrap(
            '<rect width="30" height="20" fill="#b22234"/>'
            '<path d="M0 3 H30 M0 6.5 H30 M0 10 H30 M0 13.5 H30 M0 17 H30" stroke="#fff" stroke-width="1.6"/>'
            '<rect width="13" height="10.8" fill="#3c3b6e"/>'
            '<circle cx="3.2" cy="3" r="0.8" fill="#fff"/><circle cx="6.5" cy="3" r="0.8" fill="#fff"/><circle cx="9.8" cy="3" r="0.8" fill="#fff"/>'
            '<circle cx="4.8" cy="5.5" r="0.8" fill="#fff"/><circle cx="8.2" cy="5.5" r="0.8" fill="#fff"/>'
            '<circle cx="3.2" cy="8" r="0.8" fill="#fff"/><circle cx="6.5" cy="8" r="0.8" fill="#fff"/><circle cx="9.8" cy="8" r="0.8" fill="#fff"/>'
        ),
    ),
    (
        "UY",
        "Uruguay",
        _svg_wrap(
            '<rect width="30" height="20" fill="#fff"/>'
            '<path d="M0 3.3 H30 M0 7.8 H30 M0 12.2 H30 M0 16.7 H30" stroke="#0038a8" stroke-width="2.2"/>'
            '<rect width="11" height="10.5" fill="#fff"/>'
            '<circle cx="5.5" cy="5.2" r="2.6" fill="#fcd116" stroke="#b87300" stroke-width="0.5"/>'
        ),
    ),
    (
        "VE",
        "Venezuela",
        _svg_wrap(
            '<rect width="30" height="6.67" fill="#ffcc00"/>'
            '<rect y="6.67" width="30" height="6.67" fill="#00247d"/>'
            '<rect y="13.33" width="30" height="6.67" fill="#cf142b"/>'
            '<path d="M11 11.2 Q15 8.5 19 11.2" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="1 1.1"/>'
        ),
    ),
]


def make_country_model(db):
    """Create and bind the auxiliary Country OxiModel to the app's OxiDB."""

    class Country(OxiModel):
        __db__ = db
        __table__ = "countries"

        id: int = Field(primary_key=True, auto_increment=True, label="ID")
        code: str = Field(required=True, unique=True, max_length=8, label="Code")
        name: str = Field(required=True, max_length=80, label="Name")
        flag_svg: str = Field(field_type="textarea", default="", label="Flag SVG")

    return Country


async def seed_countries(CountryModel) -> None:
    """Idempotently populate the countries table with International + curated nations."""
    existing = {c.code for c in await CountryModel.all()}
    for code, name, flag_svg in SEED_COUNTRIES:
        if code not in existing:
            await CountryModel.create(code=code, name=name, flag_svg=flag_svg)


# ---------------------------------------------------------------------------
# Stock Chess Avatars (self-contained SVG data URIs)
# ---------------------------------------------------------------------------


def _avatar_svg_uri(bg: str, ring: str, fg: str, glyph: str) -> str:
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
        f'<circle cx="32" cy="32" r="30" fill="{bg}" stroke="{ring}" stroke-width="3"/>'
        f'<text x="32" y="44" text-anchor="middle" font-size="36" '
        f'font-family="serif" fill="{fg}">{glyph}</text>'
        "</svg>"
    )
    b64 = base64.b64encode(svg.encode("utf-8")).decode("ascii")
    return f"data:image/svg+xml;base64,{b64}"


STOCK_AVATARS: list[dict[str, str]] = [
    {
        "id": "stock:knight-white",
        "label": "White Knight",
        "src": _avatar_svg_uri("#f7f4ea", "#163f2a", "#163f2a", "&#9816;"),
    },
    {
        "id": "stock:knight-black",
        "label": "Black Knight",
        "src": _avatar_svg_uri("#163f2a", "#d4af37", "#f7f4ea", "&#9822;"),
    },
    {
        "id": "stock:king-gold",
        "label": "Gold King",
        "src": _avatar_svg_uri("#2b2416", "#d4af37", "#f3d97d", "&#9818;"),
    },
    {
        "id": "stock:queen-emerald",
        "label": "Emerald Queen",
        "src": _avatar_svg_uri("#184d35", "#e8d595", "#ffffff", "&#9819;"),
    },
    {
        "id": "stock:rook-slate",
        "label": "Slate Rook",
        "src": _avatar_svg_uri("#2c3e50", "#c9d6e3", "#f8fafc", "&#9820;"),
    },
    {
        "id": "stock:bishop-crimson",
        "label": "Crimson Bishop",
        "src": _avatar_svg_uri("#6b1d28", "#e8c87a", "#fff7eb", "&#9821;"),
    },
    {
        "id": "stock:pawn-ivory",
        "label": "Ivory Pawn",
        "src": _avatar_svg_uri("#ebe3cf", "#6b5538", "#3b2c1a", "&#9823;"),
    },
    {
        "id": "stock:king-royal",
        "label": "Royal King",
        "src": _avatar_svg_uri("#1e3a5f", "#d4af37", "#f7f5ef", "&#9812;"),
    },
]

STOCK_AVATAR_MAP: dict[str, str] = {a["id"]: a["src"] for a in STOCK_AVATARS}


def is_valid_avatar(value: str | None) -> bool:
    if not value or not isinstance(value, str):
        return False
    if value in STOCK_AVATAR_MAP:
        return True
    if len(value) <= MAX_CUSTOM_AVATAR_LEN and _DATA_IMAGE_RE.match(value):
        return True
    return False


def resolve_avatar_src(value: str | None) -> str:
    if value and isinstance(value, str):
        if value in STOCK_AVATAR_MAP:
            return STOCK_AVATAR_MAP[value]
        if len(value) <= MAX_CUSTOM_AVATAR_LEN and _DATA_IMAGE_RE.match(value):
            return value
    return STOCK_AVATAR_MAP[DEFAULT_AVATAR]
