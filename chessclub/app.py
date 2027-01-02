# -*- coding: utf-8 -*-
"""Main OxiApp entry point for chessclub."""

import datetime
import html
import json
import random
import time
from pathlib import Path
from typing import Any
from urllib.parse import quote

from countries import (
    DEFAULT_AVATAR,
    DEFAULT_COUNTRY_CODE,
    DEFAULT_ELO,
    STOCK_AVATARS,
    is_valid_avatar,
    make_country_model,
    resolve_avatar_src,
    seed_countries,
)
from i18n import DEFAULT_LANG, SUPPORTED_LANGS, get_bundle, normalize_lang, translate
from library_search import ensure_library_index, pgn_dedup_key, search_library_disk
from puzzles import POPULAR_THEMES, get_random_puzzle
from lounge import (
    LoungeManager,
    POSTAL_CONTROLS,
    TIME_CONTROLS,
    make_active_table_model,
    make_saved_game_model,
)
from oxi.auth_backends import hash_password, verify_password
from oxi.model import Field, OxiDB, OxiModel
from oxi.oxiapp import OxiApp, current_session
from oxi.static import static_app
from oxi.tina.websocket import WebSocket, WSDisconnection

BASE_DIR = Path(__file__).resolve().parent
GAMES_DIR = BASE_DIR.parent / "games"
LIBRARY_DIR = GAMES_DIR / "Library"
PUZZLES_DIR = GAMES_DIR / "Puzzles"
LIBRARY_INDEX_PATH = BASE_DIR / "data" / "library_index.sqlite"
CLUB_NAME = "4Knights"
ASSET_VERSION = str(int(time.time()))
app = OxiApp("chessclub", template_dir=str(BASE_DIR / "templates"))

SUPPORTED_THEMES = ("chessy-light", "chessy-dark")
DEFAULT_THEME = "chessy-light"
SUPPORTED_BOARD_THEMES = ("wood", "green", "blue", "acqua", "teal")
DEFAULT_BOARD_THEME = "wood"
PREF_COOKIE_MAX_AGE = 365 * 24 * 3600  # 1 year
COOKIE_LANG = "4k_lang"
COOKIE_THEME = "4k_theme"
COOKIE_BOARD_THEME = "4k_board_theme"
COOKIE_SOUND = "4k_sound"
DEFAULT_SOUND = True
THEME_NAV_COLORS = {
    "chessy-light": {"bg": "#163f2a", "fg": "#f7f5ef", "sel": "#d4af37"},
    "chessy-dark": {"bg": "#0e1f16", "fg": "#edeae1", "sel": "#d4af37"},
}

# ---------------------------------------------------------------------------
# Database & Users Model (SQLite WAL in data/app.sqlite)
# ---------------------------------------------------------------------------

db = OxiDB(str(BASE_DIR / "data" / "app.sqlite")).bind(app)


class User(OxiModel):
    __db__ = db
    __table__ = "users"

    id: int = Field(primary_key=True, auto_increment=True, label="ID")
    fullname: str = Field(required=True, max_length=120, label="Full Name")
    nickname: str = Field(required=True, unique=True, max_length=60, label="Nickname")
    email: str = Field(field_type="email", required=True, unique=True, max_length=120, label="Email")
    role: str = Field(default="user", choices=["user", "admin"], label="Role")
    password_hash: str = Field(required=True, show_in_list=False, editable=False)
    elo: int = Field(default=DEFAULT_ELO, label="ELO")
    rated_games: int = Field(default=0, label="Rated Games", show_in_list=False, editable=False)
    peak_elo: int = Field(default=DEFAULT_ELO, label="Peak ELO", show_in_list=False, editable=False)
    country_code: str = Field(default=DEFAULT_COUNTRY_CODE, max_length=8, label="Country")
    avatar: str = Field(field_type="textarea", default=DEFAULT_AVATAR, show_in_list=False, editable=False)
    member_since: str = Field(field_type="date", auto_now_add=True, label="Member Since", editable=False)
    pref_lang: str = Field(default="", max_length=8, show_in_list=False, editable=False)
    pref_theme: str = Field(default="", max_length=32, show_in_list=False, editable=False)
    pref_board_theme: str = Field(default="", max_length=32, show_in_list=False, editable=False)
    pref_sound: str = Field(default="1", max_length=4, show_in_list=False, editable=False)


class UserAccess(OxiModel):
    __db__ = db
    __table__ = "user_access"

    user_id: int = Field(primary_key=True, label="User ID")
    last_login: str = Field(default="", max_length=32, label="Last Login")
    last_seen: str = Field(default="", max_length=32, label="Last Seen")
    last_logout: str = Field(default="", max_length=32, label="Last Logout")


class Message(OxiModel):
    __db__ = db
    __table__ = "messages"

    id: int = Field(primary_key=True, auto_increment=True, label="ID")
    from_user_id: int = Field(required=True, label="From")
    to_user_id: int = Field(required=True, label="To")
    created_at: str = Field(default="", max_length=32, label="Date")
    title: str = Field(required=True, max_length=120, label="Title")
    body: str = Field(field_type="textarea", required=True, max_length=2000, label="Message")


class Challenge(OxiModel):
    __db__ = db
    __table__ = "challenges"

    id: int = Field(primary_key=True, auto_increment=True, label="ID")
    from_user_id: int = Field(required=True, label="Challenger")
    to_user_id: int = Field(required=True, label="Opponent")
    time_control: str = Field(default="1d", max_length=16, label="Time Control")
    color_pref: str = Field(default="random", max_length=10, label="Color")
    rated: int = Field(default=0, label="Rated")
    status: str = Field(default="pending", max_length=16, label="Status")
    table_id: str = Field(default="", max_length=16, label="Table ID")
    created_at: str = Field(default="", max_length=32, label="Date")


class Notification(OxiModel):
    __db__ = db
    __table__ = "notifications"

    id: int = Field(primary_key=True, auto_increment=True, label="ID")
    user_id: int = Field(required=True, label="User")
    type: str = Field(required=True, max_length=32, label="Type")
    ref_id: int = Field(default=0, label="Ref ID")
    read: int = Field(default=0, label="Read")
    created_at: str = Field(default="", max_length=32, label="Date")


ONLINE_TIMEOUT_SECONDS = 150
TOUCH_THROTTLE_SECONDS = 30
_last_touch_mono: dict[int, float] = {}

_ONLINE_CHECK_SVG = (
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" '
    'style="display:inline-block;vertical-align:middle;">'
    '<path d="M4 12.8 L9.2 18 L20.2 6.8 L17.9 4.5 L9.2 13.3 L6.3 10.4 Z" '
    'fill="#1fd63a" stroke="#111111" stroke-width="1.5" stroke-linejoin="round"/>'
    "</svg>"
)
_OFFLINE_CROSS_SVG = (
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" '
    'style="display:inline-block;vertical-align:middle;">'
    '<path d="M6.3 4.5 L12 10.2 L17.7 4.5 L19.8 6.6 L14.1 12.3 L19.8 18 L17.7 20.1 '
    'L12 14.4 L6.3 20.1 L4.2 18 L9.9 12.3 L4.2 6.6 Z" '
    'fill="#f03219" stroke="#111111" stroke-width="1.5" stroke-linejoin="round"/>'
    "</svg>"
)


def _utc_now_iso() -> str:
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _parse_utc_iso(value: str | None) -> datetime.datetime | None:
    if not value:
        return None
    try:
        return datetime.datetime.strptime(value, "%Y-%m-%dT%H:%M:%SZ").replace(
            tzinfo=datetime.timezone.utc
        )
    except ValueError:
        return None


async def _record_user_login(user_id: int) -> None:
    now = _utc_now_iso()
    rec = await UserAccess.get(user_id)
    if rec is None:
        await UserAccess.create(
            user_id=user_id,
            last_login=now,
            last_seen=now,
            last_logout="",
        )
    else:
        await rec.update(last_login=now, last_seen=now, last_logout="")
    _last_touch_mono[user_id] = time.monotonic()


async def _record_user_seen(user_id: int, *, force: bool = False) -> None:
    mono = time.monotonic()
    if not force and (mono - _last_touch_mono.get(user_id, 0.0)) < TOUCH_THROTTLE_SECONDS:
        return
    now = _utc_now_iso()
    rec = await UserAccess.get(user_id)
    if rec is None:
        await UserAccess.create(
            user_id=user_id,
            last_login=now,
            last_seen=now,
            last_logout="",
        )
    else:
        await rec.update(last_seen=now)
    _last_touch_mono[user_id] = mono


async def _record_user_logout(user_id: int) -> None:
    now = _utc_now_iso()
    rec = await UserAccess.get(user_id)
    if rec is None:
        await UserAccess.create(
            user_id=user_id,
            last_login="",
            last_seen="",
            last_logout=now,
        )
    else:
        await rec.update(last_logout=now)
    _last_touch_mono.pop(user_id, None)


def _is_user_online(
    access: UserAccess | None,
    ws_online_ids: set[int],
    user_id: int,
    now_utc: datetime.datetime | None = None,
) -> bool:
    if user_id in ws_online_ids:
        return True
    if access is None or not access.last_seen:
        return False
    if access.last_logout and access.last_logout >= access.last_seen:
        return False
    seen_dt = _parse_utc_iso(access.last_seen)
    if seen_dt is None:
        return False
    now = now_utc or datetime.datetime.now(datetime.timezone.utc)
    return (now - seen_dt).total_seconds() <= ONLINE_TIMEOUT_SECONDS


def render_online_badge_html(is_online: bool, lang: str, access: UserAccess | None = None) -> str:
    """Reusable online/offline status icon (green check / red cross) with tooltip."""
    status_lbl = translate(lang, "status_online" if is_online else "status_offline")
    parts = [status_lbl]
    if access is not None:
        if access.last_login:
            parts.append(f"{translate(lang, 'access_last_login')}: {access.last_login.replace('T', ' ').rstrip('Z')} UTC")
        if access.last_seen:
            parts.append(f"{translate(lang, 'access_last_seen')}: {access.last_seen.replace('T', ' ').rstrip('Z')} UTC")
        if access.last_logout:
            parts.append(f"{translate(lang, 'access_last_logout')}: {access.last_logout.replace('T', ' ').rstrip('Z')} UTC")
    tip = html.escape(" | ".join(parts))
    svg = _ONLINE_CHECK_SVG if is_online else _OFFLINE_CROSS_SVG
    return (
        f'<span class="online-status-badge" title="{tip}" '
        f'aria-label="{html.escape(status_lbl)}">{svg}</span>'
    )


Country = make_country_model(db)
SavedGame = make_saved_game_model(db)
ActiveTable = make_active_table_model(db)
lounge_manager = LoungeManager(SavedGame, user_model=User, active_table_model=ActiveTable)


_db_ready = False


async def _ensure_db() -> None:
    global _db_ready
    if _db_ready:
        return
    await Country.create_table()
    await seed_countries(Country)
    await User.create_table()
    await UserAccess.create_table()
    await Message.create_table()
    await Challenge.create_table()
    await Notification.create_table()
    # Idempotently migrate existing SQLite databases to add preference & profile columns
    existing_cols = {row["name"] for row in await db.fetchall("PRAGMA table_info(users)")}
    migrations = (
        ("pref_lang", "TEXT DEFAULT ''"),
        ("pref_theme", "TEXT DEFAULT ''"),
        ("pref_board_theme", "TEXT DEFAULT ''"),
        ("pref_sound", "TEXT DEFAULT '1'"),
        ("elo", f"INTEGER DEFAULT {DEFAULT_ELO}"),
        ("rated_games", "INTEGER DEFAULT 0"),
        ("peak_elo", f"INTEGER DEFAULT {DEFAULT_ELO}"),
        ("country_code", f"TEXT DEFAULT '{DEFAULT_COUNTRY_CODE}'"),
        ("avatar", f"TEXT DEFAULT '{DEFAULT_AVATAR}'"),
        ("member_since", "TEXT DEFAULT ''"),
    )
    for col, col_def in migrations:
        if col not in existing_cols:
            await db.execute(f"ALTER TABLE users ADD COLUMN {col} {col_def}")
    await db.execute(f"UPDATE users SET elo = {DEFAULT_ELO} WHERE elo IS NULL")
    await db.execute("UPDATE users SET rated_games = 0 WHERE rated_games IS NULL")
    await db.execute(f"UPDATE users SET peak_elo = COALESCE(elo, {DEFAULT_ELO}) WHERE peak_elo IS NULL")
    await db.execute(
        f"UPDATE users SET country_code = '{DEFAULT_COUNTRY_CODE}' "
        "WHERE country_code IS NULL OR country_code = ''"
    )
    await db.execute(
        f"UPDATE users SET avatar = '{DEFAULT_AVATAR}' "
        "WHERE avatar IS NULL OR avatar = ''"
    )
    await db.execute(
        "UPDATE users SET member_since = '2026-12-31' "
        "WHERE member_since IS NULL OR member_since = ''"
    )
    await SavedGame.create_table()
    await ActiveTable.create_table()
    # Idempotently migrate lounge_games for rated games & FIDE ELO variations
    existing_game_cols = {row["name"] for row in await db.fetchall("PRAGMA table_info(lounge_games)")}
    game_migrations = (
        ("rated", "INTEGER DEFAULT 0"),
        ("white_elo", "INTEGER DEFAULT 0"),
        ("black_elo", "INTEGER DEFAULT 0"),
        ("white_elo_variation", "INTEGER DEFAULT 0"),
        ("black_elo_variation", "INTEGER DEFAULT 0"),
    )
    for col, col_def in game_migrations:
        if col not in existing_game_cols:
            await db.execute(f"ALTER TABLE lounge_games ADD COLUMN {col} {col_def}")
    await db.execute("UPDATE lounge_games SET rated = 0 WHERE rated IS NULL")
    await db.execute("UPDATE lounge_games SET white_elo = 0 WHERE white_elo IS NULL")
    await db.execute("UPDATE lounge_games SET black_elo = 0 WHERE black_elo IS NULL")
    await db.execute("UPDATE lounge_games SET white_elo_variation = 0 WHERE white_elo_variation IS NULL")
    await db.execute("UPDATE lounge_games SET black_elo_variation = 0 WHERE black_elo_variation IS NULL")
    if await User.count() == 0:
        await User.create(
            fullname="Lonely User",
            nickname="user",
            email="user@oximail.com",
            role="user",
            password_hash=hash_password("user"),
        )
        await User.create(
            fullname="Master Admin",
            nickname="admin",
            email="admin@oximail.com",
            role="admin",
            password_hash=hash_password("admin"),
        )
    _db_ready = True


@app.on_startup
async def _startup() -> None:
    await _ensure_db()
    lounge_manager.set_on_timed_game_finished(_flush_deferred_notifications)
    await lounge_manager.restore_active_tables()
    lounge_manager.start_background_tasks()


@app.on_shutdown
async def _shutdown() -> None:
    await lounge_manager.persist_all_active_tables()
    await lounge_manager.stop_background_tasks()


# ---------------------------------------------------------------------------
# Session & Cookie Preferences (Language, UI Theme, Board Look, Guest Identity)
# ---------------------------------------------------------------------------


def _parse_accept_language(header_value: str | bytes | None) -> str:
    """Parse an HTTP Accept-Language header and return the best supported lang."""
    if not header_value:
        return DEFAULT_LANG
    if isinstance(header_value, (bytes, bytearray)):
        text = header_value.decode("latin-1", errors="ignore")
    else:
        text = str(header_value)

    candidates: list[tuple[float, int, str]] = []
    for idx, part in enumerate(text.split(",")):
        item = part.strip()
        if not item:
            continue
        pieces = item.split(";")
        tag = pieces[0].strip().lower()
        if not tag or tag == "*":
            continue
        q = 1.0
        for param in pieces[1:]:
            param = param.strip().lower()
            if param.startswith("q="):
                try:
                    q = float(param[2:])
                except ValueError:
                    q = 0.0
                break
        if q <= 0.0:
            continue
        primary = tag.split("-")[0]
        if primary in SUPPORTED_LANGS:
            candidates.append((q, -idx, primary))

    if not candidates:
        return DEFAULT_LANG
    candidates.sort(reverse=True)
    return candidates[0][2]


def _detect_browser_lang() -> str:
    ctx = current_session.get()
    if not ctx:
        return DEFAULT_LANG
    scope = ctx.get("scope") or {}
    for k, v in scope.get("headers") or ():
        key_b = k.lower() if isinstance(k, (bytes, bytearray)) else str(k).lower().encode("latin-1")
        if key_b == b"accept-language":
            return _parse_accept_language(v)
    return DEFAULT_LANG


def _set_pref_cookie(name: str, value: str) -> None:
    app.set_cookie(name, value, max_age=PREF_COOKIE_MAX_AGE, path="/", samesite="Lax")


async def _save_user_pref(field: str, value: str) -> None:
    """Persist a preference to the logged-in user's DB record, if authenticated."""
    logged_user = await app.current_user()
    if not logged_user or not logged_user.get("id"):
        return
    await _ensure_db()
    record = await User.get(logged_user["id"])
    if record is not None:
        await record.update(**{field: value})


def _current_lang() -> str:
    raw = app.session.get("lang")
    if isinstance(raw, str) and raw.strip().lower() in SUPPORTED_LANGS:
        return raw.strip().lower()
    cookie_val = app.get_cookie(COOKIE_LANG)
    if cookie_val and cookie_val.strip().lower() in SUPPORTED_LANGS:
        lang = cookie_val.strip().lower()
    else:
        lang = _detect_browser_lang()
    app.session["lang"] = lang
    return lang


def _current_theme() -> str:
    raw = app.session.get("theme")
    if isinstance(raw, str) and raw in SUPPORTED_THEMES:
        return raw
    cookie_val = app.get_cookie(COOKIE_THEME)
    if cookie_val and cookie_val in SUPPORTED_THEMES:
        theme = cookie_val
    else:
        theme = DEFAULT_THEME
    app.session["theme"] = theme
    return theme


def _current_board_theme() -> str:
    raw = app.session.get("board_theme")
    if isinstance(raw, str) and raw in SUPPORTED_BOARD_THEMES:
        return raw
    cookie_val = app.get_cookie(COOKIE_BOARD_THEME)
    if cookie_val and cookie_val.strip().lower() in SUPPORTED_BOARD_THEMES:
        board_theme = cookie_val.strip().lower()
    else:
        board_theme = DEFAULT_BOARD_THEME
    app.session["board_theme"] = board_theme
    return board_theme


def _current_sound() -> bool:
    raw = app.session.get("sound")
    if isinstance(raw, bool):
        return raw
    if isinstance(raw, str) and raw in ("0", "1"):
        val = raw == "1"
        app.session["sound"] = val
        return val
    cookie_val = app.get_cookie(COOKIE_SOUND)
    if cookie_val in ("0", "1"):
        val = cookie_val == "1"
    else:
        val = DEFAULT_SOUND
    app.session["sound"] = val
    return val


def _ensure_guest_number() -> str:
    num = app.session.get("guest_num")
    if not num:
        num = f"{random.randint(1, 999):03d}"
        app.session["guest_num"] = num
    return str(num)


async def _get_countries() -> tuple[list[Any], dict[str, Any]]:
    """Return (ordered_countries_list, {code: Country}) with INT always first."""
    all_countries = await Country.all(order_by="name")
    ordered = sorted(
        all_countries,
        key=lambda c: (0 if c.code == DEFAULT_COUNTRY_CODE else 1, c.name.lower()),
    )
    by_code = {c.code: c for c in ordered}
    return ordered, by_code


def _build_country_options_html(countries: list, selected_code: str) -> str:
    opts = []
    for c in countries:
        sel = " selected" if c.code == selected_code else ""
        opts.append(
            f'<option value="{html.escape(c.code)}"{sel}>'
            f"{html.escape(c.name)} ({html.escape(c.code)})"
            "</option>"
        )
    return "".join(opts)


def _build_avatar_picker_html(selected_avatar: str) -> str:
    buttons = []
    for av in STOCK_AVATARS:
        active = " is-selected" if av["id"] == selected_avatar else ""
        buttons.append(
            f'<button type="button" class="avatar-choice{active}" '
            f'data-avatar-id="{html.escape(av["id"])}" '
            f'title="{html.escape(av["label"])}" '
            f'aria-label="{html.escape(av["label"])}">'
            f'<img src="{av["src"]}" alt="{html.escape(av["label"])}">'
            "</button>"
        )
    return "".join(buttons)


async def _resolve_session_user(lang: str) -> tuple[dict | None, dict]:
    """Return (logged_in_user_or_none, session_user_dict).

    Every session always has an active user: either the logged-in account or
    a persistent Guest/Invitado/Ospite 001..999 identity.
    """
    _, countries_by_code = await _get_countries()
    default_country = countries_by_code.get(DEFAULT_COUNTRY_CODE)
    default_flag = default_country.flag_svg if default_country else ""

    logged_user = await app.current_user()
    if logged_user:
        session_user = dict(logged_user)
        if logged_user.get("id"):
            await _record_user_seen(int(logged_user["id"]))
        record = await User.get(logged_user["id"]) if logged_user.get("id") else None
        elo = int(record.elo) if (record and record.elo is not None) else DEFAULT_ELO
        cc = (record.country_code if record and record.country_code else DEFAULT_COUNTRY_CODE)
        country_obj = countries_by_code.get(cc) or default_country
        av_val = record.avatar if (record and record.avatar) else DEFAULT_AVATAR
        session_user["elo"] = elo
        session_user["country_code"] = country_obj.code if country_obj else DEFAULT_COUNTRY_CODE
        session_user["country_name"] = country_obj.name if country_obj else "International"
        session_user["country_flag_svg"] = country_obj.flag_svg if country_obj else default_flag
        session_user["avatar"] = av_val
        session_user["avatar_src"] = resolve_avatar_src(av_val)
        session_user["is_guest"] = False
        return session_user, session_user

    guest_num = _ensure_guest_number()
    prefix = translate(lang, "guest_prefix")
    guest_name = f"{prefix} {guest_num}"
    session_user = {
        "id": None,
        "fullname": guest_name,
        "nickname": f"guest_{guest_num}",
        "email": "",
        "role": "guest",
        "elo": None,
        "country_code": DEFAULT_COUNTRY_CODE,
        "country_name": "International",
        "country_flag_svg": default_flag,
        "avatar": DEFAULT_AVATAR,
        "avatar_src": resolve_avatar_src(DEFAULT_AVATAR),
        "is_guest": True,
        "guest_num": guest_num,
    }
    return None, session_user


# ---------------------------------------------------------------------------
# Template & Flash Helpers
# ---------------------------------------------------------------------------


async def _render_flashes() -> str:
    flashes = await app.get_flashes()
    if not flashes:
        return ""
    items = []
    for f in flashes:
        lvl = html.escape(str(f.level))
        msg = html.escape(str(f.msg))
        items.append(
            f'<div class="flash flash-{lvl}" role="status">'
            f"<span>{msg}</span>"
            f'<button type="button" class="flash-close" aria-label="Dismiss" onclick="this.parentElement.remove()">&times;</button>'
            f"</div>"
        )
    return '<div class="oxi-container" style="flex:0 0 auto;padding-bottom:0;">' + "".join(items) + "</div>"


async def _render_page(template_name: str, **context):
    await _ensure_db()
    lang = _current_lang()
    theme = _current_theme()
    board_theme = _current_board_theme()
    sound_enabled = _current_sound()
    logged_user, session_user = await _resolve_session_user(lang)
    is_admin = bool(logged_user and logged_user.get("role") == "admin")
    bundle = get_bundle(lang, clubname=CLUB_NAME)

    context.setdefault("clubname", CLUB_NAME)
    context.setdefault("asset_v", ASSET_VERSION)
    context.setdefault("version", app.version)
    context.setdefault("current_user", logged_user)
    context.setdefault("session_user", session_user)
    context.setdefault("is_authenticated", logged_user is not None)
    context.setdefault("is_authenticated_flag", "1" if logged_user is not None else "0")
    context.setdefault("is_admin", is_admin)
    context.setdefault("lang", lang)
    context.setdefault("sel_lang_en", "selected" if lang == "en" else "")
    context.setdefault("sel_lang_es", "selected" if lang == "es" else "")
    context.setdefault("sel_lang_it", "selected" if lang == "it" else "")
    nav_palette = THEME_NAV_COLORS[theme]
    context.setdefault("theme", theme)
    context.setdefault("board_theme", board_theme)
    context.setdefault("sound_enabled", "1" if sound_enabled else "0")
    context.setdefault("sound_checked", "checked" if sound_enabled else "")
    for bt in SUPPORTED_BOARD_THEMES:
        context.setdefault(f"sel_board_{bt}", "selected" if board_theme == bt else "")
    context.setdefault("nav_bg_color", nav_palette["bg"])
    context.setdefault("nav_fg_color", nav_palette["fg"])
    context.setdefault("nav_sel_color", nav_palette["sel"])
    context.setdefault("sel_theme_light", "selected" if theme == "chessy-light" else "")
    context.setdefault("sel_theme_dark", "selected" if theme == "chessy-dark" else "")
    context.setdefault("t", bundle)
    context.setdefault("csrf_token", html.escape(str(app.session.get("csrf_token", ""))))
    context.setdefault("flashes_html", await _render_flashes())
    return await app.render(template_name, **context)


# ---------------------------------------------------------------------------
# Preference Endpoints (Language, UI Theme & Board Look)
# ---------------------------------------------------------------------------


@app.get("/set-lang/<lang>")
async def set_lang(lang: str):
    code = lang.strip().lower()
    if code in SUPPORTED_LANGS:
        app.session["lang"] = code
        _set_pref_cookie(COOKIE_LANG, code)
        await _save_user_pref("pref_lang", code)
    return b"ok"


@app.get("/set-theme/<theme>")
async def set_theme(theme: str):
    if theme in SUPPORTED_THEMES:
        app.session["theme"] = theme
        _set_pref_cookie(COOKIE_THEME, theme)
        await _save_user_pref("pref_theme", theme)
    return b"ok"


@app.get("/set-board-theme/<board_theme>")
async def set_board_theme(board_theme: str):
    bt = board_theme.strip().lower()
    if bt in SUPPORTED_BOARD_THEMES:
        app.session["board_theme"] = bt
        _set_pref_cookie(COOKIE_BOARD_THEME, bt)
        await _save_user_pref("pref_board_theme", bt)
    return b"ok"


@app.get("/set-sound/<state>")
async def set_sound(state: str):
    s = state.strip().lower()
    if s in ("1", "on", "true", "0", "off", "false"):
        enabled = s in ("1", "on", "true")
        flag = "1" if enabled else "0"
        app.session["sound"] = enabled
        _set_pref_cookie(COOKIE_SOUND, flag)
        await _save_user_pref("pref_sound", flag)
    return b"ok"


# ---------------------------------------------------------------------------
# Public Pages & Authentication
# ---------------------------------------------------------------------------


@app.get("/")
async def home():
    return await _render_page("index.html")


@app.get("/practice")
async def practice():
    return await _render_page("practice.html")


@app.get("/library")
async def library():
    return await _render_page("library.html")


@app.get("/puzzles")
async def puzzles_page():
    return await _render_page("puzzles.html")


@app.get("/api/puzzles/next", content_type="application/json; charset=utf-8")
async def api_puzzles_next():
    difficulty = str(app.form.get("difficulty", "any") or "any").strip().lower()
    theme = str(app.form.get("theme", "") or "").strip()
    exclude_raw = str(app.form.get("exclude", "") or "").strip()
    exclude_ids = {x.strip() for x in exclude_raw.split(",") if x.strip()} if exclude_raw else None
    puz = await get_random_puzzle(
        PUZZLES_DIR,
        difficulty=difficulty,
        theme=theme,
        exclude_ids=exclude_ids,
    )
    if puz is None:
        return json.dumps({"ok": False, "error": "not_found"}).encode("utf-8")
    return json.dumps({"ok": True, "puzzle": puz}, ensure_ascii=False).encode("utf-8")


_MONTH_NAMES = {
    "en": (
        "", "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
    ),
    "es": (
        "", "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
        "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
    ),
    "it": (
        "", "Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno",
        "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre",
    ),
}


def _library_root() -> Path:
    return LIBRARY_DIR if LIBRARY_DIR.is_dir() else GAMES_DIR


def _format_library_name(raw: str) -> str:
    return raw.replace("-", " ").replace("_", " ").title()


def _scan_library_dir(directory: Path, root: Path) -> list[dict[str, Any]]:
    """Recursively scan directory for subfolders and .pgn files (ignoring .json and Puzzles)."""
    if not directory.is_dir():
        return []
    folders: list[dict[str, Any]] = []
    pgns: list[dict[str, Any]] = []
    skip_dirs = {"puzzles", "data"}
    try:
        entries = sorted(directory.iterdir(), key=lambda p: p.name.lower())
    except OSError:
        return []

    for entry in entries:
        if entry.name.startswith("."):
            continue
        if entry.is_dir():
            if directory == root and entry.name.lower() in skip_dirs:
                continue
            children = _scan_library_dir(entry, root)
            if children:
                folders.append({
                    "type": "folder",
                    "name": _format_library_name(entry.name),
                    "children": children,
                })
        elif entry.is_file() and entry.suffix.lower() == ".pgn":
            rel = entry.relative_to(root).as_posix()
            pgns.append({
                "type": "pgn",
                "name": _format_library_name(entry.stem),
                "url": f"/api/library/pgn?path={quote(rel, safe='/')}",
            })
    return folders + pgns


@app.get("/api/library/tree", content_type="application/json; charset=utf-8")
async def library_tree():
    await _ensure_db()
    lang = _current_lang()
    months = _MONTH_NAMES.get(lang, _MONTH_NAMES["en"])
    lounge_branch_name = translate(lang, "library_lounge_games")

    # 1. Dynamic branch: Lounge Games grouped by Year / Month
    lounge_children: list[dict[str, Any]] = []
    rows = await db.fetchall(
        "SELECT substr(COALESCE(NULLIF(finished_at, ''), created_at), 1, 7) AS ym, "
        "COUNT(*) AS cnt "
        "FROM lounge_games "
        "WHERE pgn IS NOT NULL AND trim(pgn) != '' "
        "GROUP BY ym "
        "ORDER BY ym DESC"
    )
    for row in rows:
        ym = str(row.get("ym") or "")
        cnt = int(row.get("cnt") or 0)
        if len(ym) == 7 and ym[4] == "-" and cnt > 0:
            try:
                yr = int(ym[:4])
                mo = int(ym[5:7])
            except ValueError:
                continue
            if 1 <= mo <= 12:
                lounge_children.append({
                    "type": "pgn",
                    "name": f"{yr} / {months[mo]} ({cnt})",
                    "url": f"/api/saved_lounge_games/{yr}/{mo}",
                    "count": cnt,
                    "source": "lounge",
                })

    tree: list[dict[str, Any]] = [
        {
            "type": "folder",
            "name": lounge_branch_name,
            "source": "lounge",
            "children": lounge_children,
        }
    ]

    # 2. Static disk branches under games/Library (recursively)
    root = _library_root()
    tree.extend(_scan_library_dir(root, root))
    return json.dumps(tree, ensure_ascii=False).encode("utf-8")


@app.get("/api/library/pgn", content_type="text/plain; charset=utf-8")
async def library_pgn_by_path():
    rel = str(app.form.get("path", "") or "").strip()
    if not rel or not rel.lower().endswith(".pgn") or "\\" in rel or ".." in rel:
        return b""
    root = _library_root().resolve()
    target = (root / rel).resolve()
    try:
        target.relative_to(root)
    except ValueError:
        return b""
    if not target.is_file():
        return b""
    return target.read_bytes()


@app.get("/api/library/search", content_type="text/plain; charset=utf-8")
async def library_search():
    """Search library PGNs (and optionally Lounge games) by header criteria and return combined PGN."""
    await _ensure_db()
    player_a = str(app.form.get("player_a", "") or "").strip()
    player_b = str(app.form.get("player_b", "") or "").strip()
    ignore_colors = str(app.form.get("ignore_colors", "0") or "0").strip().lower() in ("1", "true", "on", "yes")
    result = str(app.form.get("result", "") or "").strip()
    eco = str(app.form.get("eco", "") or "").strip().upper()
    include_lounge = str(app.form.get("include_lounge", "1") or "1").strip().lower() in ("1", "true", "on", "yes")

    def _parse_int(val: Any) -> int | None:
        s = str(val or "").strip()
        if not s:
            return None
        try:
            return int(s)
        except ValueError:
            return None

    year_from = _parse_int(app.form.get("year_from"))
    year_to = _parse_int(app.form.get("year_to"))
    limit = _parse_int(app.form.get("limit")) or 200
    limit = max(1, min(500, limit))

    # Require at least one criterion to avoid dumping the entire library
    if not any([player_a, player_b, result, eco, year_from is not None, year_to is not None]):
        return b""

    pgns: list[str] = []
    seen_keys: set[str] = set()

    # 1. Optionally search saved Lounge games in SQLite
    if include_lounge:
        l_where = ["pgn IS NOT NULL", "trim(pgn) != ''"]
        l_params: list[Any] = []
        pa = player_a.lower()
        pb = player_b.lower()
        if ignore_colors:
            if pa and pb:
                l_where.append(
                    "((LOWER(white_name) LIKE ? AND LOWER(black_name) LIKE ?) "
                    "OR (LOWER(white_name) LIKE ? AND LOWER(black_name) LIKE ?))"
                )
                l_params.extend([f"%{pa}%", f"%{pb}%", f"%{pb}%", f"%{pa}%"])
            elif pa or pb:
                p = pa or pb
                l_where.append("(LOWER(white_name) LIKE ? OR LOWER(black_name) LIKE ?)")
                l_params.extend([f"%{p}%", f"%{p}%"])
        else:
            if pa:
                l_where.append("LOWER(white_name) LIKE ?")
                l_params.append(f"%{pa}%")
            if pb:
                l_where.append("LOWER(black_name) LIKE ?")
                l_params.append(f"%{pb}%")
        if result in ("1-0", "0-1", "1/2-1/2"):
            l_where.append("result = ?")
            l_params.append(result)
        if eco:
            l_where.append("UPPER(eco) LIKE ?")
            l_params.append(f"{eco}%")
        if year_from is not None:
            l_where.append("CAST(substr(COALESCE(NULLIF(finished_at, ''), created_at), 1, 4) AS INTEGER) >= ?")
            l_params.append(year_from)
        if year_to is not None:
            l_where.append("CAST(substr(COALESCE(NULLIF(finished_at, ''), created_at), 1, 4) AS INTEGER) <= ?")
            l_params.append(year_to)

        l_rows = await db.fetchall(
            f"SELECT pgn FROM lounge_games WHERE {' AND '.join(l_where)} ORDER BY id DESC LIMIT ?",
            tuple([*l_params, limit]),
        )
        for r in l_rows:
            txt = str(r.get("pgn") or "").strip()
            if txt:
                k = pgn_dedup_key(txt)
                if k not in seen_keys:
                    seen_keys.add(k)
                    pgns.append(txt)

    # 2. Search indexed disk PGNs in games/Library
    remaining = max(0, limit - len(pgns))
    if remaining > 0:
        disk_pgns, _total = await search_library_disk(
            LIBRARY_INDEX_PATH,
            _library_root(),
            player_a=player_a,
            player_b=player_b,
            ignore_colors=ignore_colors,
            result=result,
            eco=eco,
            year_from=year_from,
            year_to=year_to,
            limit=remaining,
        )
        for p in disk_pgns:
            k = pgn_dedup_key(p)
            if k not in seen_keys:
                seen_keys.add(k)
                pgns.append(p)

    return ("\n\n".join(pgns) + ("\n" if pgns else "")).encode("utf-8")


@app.get("/api/library/collections", content_type="application/json; charset=utf-8")
async def library_collections():
    await _ensure_db()
    lang = _current_lang()
    months = _MONTH_NAMES.get(lang, _MONTH_NAMES["en"])
    lounge_label = translate(lang, "nav_lounge")
    items = []

    # Virtual monthly collections of Play Lounge games from SQLite
    rows = await db.fetchall(
        "SELECT substr(COALESCE(NULLIF(finished_at, ''), created_at), 1, 7) AS ym, "
        "COUNT(*) AS cnt "
        "FROM lounge_games "
        "WHERE pgn IS NOT NULL AND trim(pgn) != '' "
        "GROUP BY ym "
        "ORDER BY ym DESC"
    )
    for row in rows:
        ym = str(row.get("ym") or "")
        cnt = int(row.get("cnt") or 0)
        if len(ym) == 7 and ym[4] == "-" and cnt > 0:
            try:
                yr = int(ym[:4])
                mo = int(ym[5:7])
            except ValueError:
                continue
            if 1 <= mo <= 12:
                title = f"{CLUB_NAME} {lounge_label} — {months[mo]} {yr} ({cnt})"
                items.append({
                    "file": f"lounge-{yr:04d}-{mo:02d}.pgn",
                    "url": f"/api/saved_lounge_games/{yr}/{mo}",
                    "title": title,
                    "source": "lounge",
                })

    # Static PGN collections from games/
    if GAMES_DIR.is_dir():
        for p in sorted(GAMES_DIR.glob("*.pgn"), key=lambda x: x.name.lower()):
            title = p.stem.replace("-", " ").replace("_", " ").title()
            items.append({
                "file": p.name,
                "url": f"/api/library/pgn/{p.name}",
                "title": title,
                "source": "file",
            })
    return json.dumps(items, ensure_ascii=False).encode("utf-8")


@app.get("/api/library/pgn/<filename>", content_type="text/plain; charset=utf-8")
async def library_pgn_file(filename: str):
    if (
        not filename.endswith(".pgn")
        or "/" in filename
        or "\\" in filename
        or ".." in filename
    ):
        return b""
    root = _library_root().resolve()
    target = (root / filename).resolve()
    if not target.is_file() or target.parent != root:
        return b""
    return target.read_bytes()


@app.get("/lounge")
async def lounge():
    table_param = str(app.form.get("table", "") or "").strip()
    return await _render_page("lounge.html", initial_table_id=html.escape(table_param))


@app.get("/api/saved_lounge_games/<year:int>/<month:int>", content_type="text/plain; charset=utf-8")
async def saved_lounge_games(year: int, month: int):
    await _ensure_db()
    if not (1900 <= year <= 2999 and 1 <= month <= 12):
        return b""
    ym_prefix = f"{year:04d}-{month:02d}-%"
    rows = await db.fetchall(
        "SELECT pgn FROM lounge_games "
        "WHERE pgn IS NOT NULL AND trim(pgn) != '' "
        "AND COALESCE(NULLIF(finished_at, ''), created_at) LIKE ? "
        "ORDER BY id DESC",
        (ym_prefix,),
    )
    pgns = [str(r["pgn"]).strip() for r in rows if r.get("pgn") and str(r["pgn"]).strip()]
    if not pgns:
        return b""
    return ("\n\n".join(pgns) + "\n").encode("utf-8")

def _render_user_badge_html(record: Any, countries_by_code: dict[str, Any]) -> str:
    cc = record.country_code if (record.country_code and record.country_code in countries_by_code) else DEFAULT_COUNTRY_CODE
    c_obj = countries_by_code.get(cc) or countries_by_code.get(DEFAULT_COUNTRY_CODE)
    flag_svg = c_obj.flag_svg if c_obj else ""
    c_name = html.escape(c_obj.name if c_obj else "International")
    av_src = resolve_avatar_src(record.avatar)
    elo_val = int(record.elo) if record.elo is not None else DEFAULT_ELO
    return (
        f'<span class="user-badge-inline" data-user-id="{record.id}">'
        f'<img class="avatar-sm" src="{av_src}" alt="">'
        f'<span class="user-badge-flag" title="{c_name}">{flag_svg}</span>'
        f'<span class="user-badge-name">{html.escape(record.fullname)}</span>'
        f'<span class="user-badge-elo">({elo_val})</span>'
        "</span>"
    )


def _build_user_public_info(record: Any, countries_by_code: dict[str, Any]) -> dict[str, Any]:
    cc = record.country_code if (record.country_code and record.country_code in countries_by_code) else DEFAULT_COUNTRY_CODE
    c_obj = countries_by_code.get(cc) or countries_by_code.get(DEFAULT_COUNTRY_CODE)
    return {
        "key": f"user:{record.id}",
        "name": str(record.fullname),
        "nickname": str(record.nickname),
        "is_guest": False,
        "avatar_src": resolve_avatar_src(record.avatar),
        "country_code": c_obj.code if c_obj else DEFAULT_COUNTRY_CODE,
        "country_name": c_obj.name if c_obj else "International",
        "country_flag_svg": c_obj.flag_svg if c_obj else "",
        "elo": int(record.elo) if record.elo is not None else DEFAULT_ELO,
    }


async def _hydrate_notifications(notifs: list[Notification]) -> list[dict[str, Any]]:
    if not notifs:
        return []
    _, countries_by_code = await _get_countries()
    users_cache: dict[int, Any] = {}

    async def get_user(uid: int) -> Any:
        if uid not in users_cache:
            users_cache[uid] = await User.get(uid)
        return users_cache[uid]

    items: list[dict[str, Any]] = []
    for n in notifs:
        item: dict[str, Any] = {
            "id": n.id,
            "type": n.type,
            "ref_id": n.ref_id,
            "read": bool(n.read),
            "created_at": n.created_at,
        }
        if n.type == "message":
            msg = await Message.get(n.ref_id)
            if msg is None:
                continue
            sender = await get_user(msg.from_user_id)
            item["from_user_id"] = msg.from_user_id
            item["from_name"] = sender.fullname if sender else f"User #{msg.from_user_id}"
            item["from_userinfo_html"] = (
                _render_user_badge_html(sender, countries_by_code) if sender else html.escape(item["from_name"])
            )
            item["title"] = msg.title
            item["body"] = msg.body
        elif n.type in ("defy", "defy_accepted", "defy_declined"):
            ch = await Challenge.get(n.ref_id)
            if ch is None:
                continue
            other_uid = ch.from_user_id if n.type == "defy" else ch.to_user_id
            other = await get_user(other_uid)
            item["challenge_id"] = ch.id
            item["from_user_id"] = other_uid
            item["from_name"] = other.fullname if other else f"User #{other_uid}"
            item["from_userinfo_html"] = (
                _render_user_badge_html(other, countries_by_code) if other else html.escape(item["from_name"])
            )
            item["time_control"] = ch.time_control
            item["color_pref"] = ch.color_pref
            item["rated"] = bool(ch.rated)
            item["challenge_status"] = ch.status
            item["table_id"] = ch.table_id or ""
        items.append(item)
    return items


async def _unread_notifications_for(user_id: int) -> list[Notification]:
    rows = await Notification.filter(user_id=user_id, read=0)
    rows.sort(key=lambda r: r.id, reverse=True)
    return rows


async def _deliver_notification_if_eligible(user_id: int, notif: Notification) -> None:
    if lounge_manager.is_playing_timed(user_id):
        return
    hydrated = await _hydrate_notifications([notif])
    if not hydrated:
        return
    unread = await _unread_notifications_for(user_id)
    await lounge_manager.notify_user(
        user_id,
        {
            "type": "notification",
            "notification": hydrated[0],
            "unread_count": len(unread),
        },
    )


async def _flush_deferred_notifications(user_ids: list[int]) -> None:
    for uid in user_ids:
        if lounge_manager.is_playing_timed(uid):
            continue
        unread = await _unread_notifications_for(uid)
        if not unread:
            continue
        hydrated = await _hydrate_notifications(unread[:10])
        if hydrated:
            await lounge_manager.notify_user(
                uid,
                {
                    "type": "notifications_pending",
                    "notifications": hydrated,
                    "unread_count": len(unread),
                },
            )


@app.get("/api/userinfo/<user_id:int>", content_type="text/html; charset=utf-8")
async def api_userinfo(user_id: int):
    await _ensure_db()
    record = await User.get(user_id)
    if record is None:
        return b""
    _, countries_by_code = await _get_countries()
    return _render_user_badge_html(record, countries_by_code).encode("utf-8")


@app.get("/api/users/search", content_type="application/json; charset=utf-8")
async def api_users_search():
    await _ensure_db()
    lang = _current_lang()
    q = str(app.form.get("q", "") or "").strip()
    if len(q) < 1:
        return b'{"ok":true,"results":[]}'
    logged_user = await app.current_user()
    my_id = int(logged_user["id"]) if (logged_user and logged_user.get("id")) else None
    like_pat = f"%{q.lower()}%"
    rows = await db.fetchall(
        "SELECT id FROM users "
        "WHERE LOWER(fullname) LIKE ? OR LOWER(nickname) LIKE ? OR LOWER(email) LIKE ? "
        "ORDER BY fullname ASC LIMIT 25",
        (like_pat, like_pat, like_pat),
    )
    _, countries_by_code = await _get_countries()
    all_access = {a.user_id: a for a in await UserAccess.all()}
    ws_online_ids = lounge_manager.online_user_ids()
    now_utc = datetime.datetime.now(datetime.timezone.utc)
    results: list[dict[str, Any]] = []
    for r in rows:
        uid = int(r["id"])
        if my_id is not None and uid == my_id:
            continue
        u = await User.get(uid)
        if u is None:
            continue
        access = all_access.get(uid)
        online = _is_user_online(access, ws_online_ids, uid, now_utc=now_utc)
        results.append(
            {
                "id": uid,
                "fullname": u.fullname,
                "nickname": u.nickname,
                "elo": int(u.elo) if u.elo is not None else DEFAULT_ELO,
                "online": online,
                "userinfo_html": _render_user_badge_html(u, countries_by_code),
                "online_badge_html": render_online_badge_html(online, lang, access),
            }
        )
        if len(results) >= 20:
            break
    return json.dumps({"ok": True, "results": results}, ensure_ascii=False).encode("utf-8")


@app.post("/api/messages", content_type="application/json; charset=utf-8")
async def api_send_message():
    await _ensure_db()
    logged_user = await app.current_user()
    if not (logged_user and logged_user.get("id")):
        return json.dumps({"ok": False, "error": "auth_required"}).encode("utf-8")
    my_id = int(logged_user["id"])
    try:
        to_user_id = int(app.form.get("to_user_id", 0) or 0)
    except (TypeError, ValueError):
        to_user_id = 0
    title = str(app.form.get("title", "") or "").strip()[:120]
    body = str(app.form.get("body", "") or "").strip()[:2000]
    if not to_user_id or to_user_id == my_id or not title or not body:
        return json.dumps({"ok": False, "error": "invalid_input"}).encode("utf-8")
    target = await User.get(to_user_id)
    if target is None:
        return json.dumps({"ok": False, "error": "user_not_found"}).encode("utf-8")
    now = _utc_now_iso()
    msg = await Message.create(
        from_user_id=my_id,
        to_user_id=to_user_id,
        created_at=now,
        title=title,
        body=body,
    )
    notif = await Notification.create(
        user_id=to_user_id,
        type="message",
        ref_id=msg.id,
        read=0,
        created_at=now,
    )
    await _deliver_notification_if_eligible(to_user_id, notif)
    return json.dumps({"ok": True, "id": msg.id}).encode("utf-8")


@app.post("/api/challenges", content_type="application/json; charset=utf-8")
async def api_create_challenge():
    await _ensure_db()
    logged_user = await app.current_user()
    if not (logged_user and logged_user.get("id")):
        return json.dumps({"ok": False, "error": "auth_required"}).encode("utf-8")
    my_id = int(logged_user["id"])
    try:
        to_user_id = int(app.form.get("to_user_id", 0) or 0)
    except (TypeError, ValueError):
        to_user_id = 0
    if not to_user_id or to_user_id == my_id:
        return json.dumps({"ok": False, "error": "invalid_input"}).encode("utf-8")
    target = await User.get(to_user_id)
    if target is None:
        return json.dumps({"ok": False, "error": "user_not_found"}).encode("utf-8")

    tc = str(app.form.get("time_control", "5+0") or "5+0").strip()
    if tc not in TIME_CONTROLS:
        tc = "5+0"
    color_pref = str(app.form.get("color_pref", "random") or "random").strip().lower()
    if color_pref not in ("w", "b", "random"):
        color_pref = "random"
    wants_rated = str(app.form.get("rated", "0") or "0").strip().lower() in ("1", "true", "on", "yes")

    # Enforce postal (1d/2d/3d/7d) when target user is offline
    access = await UserAccess.get(to_user_id)
    ws_online_ids = lounge_manager.online_user_ids()
    target_online = _is_user_online(access, ws_online_ids, to_user_id)
    if not target_online and tc not in POSTAL_CONTROLS:
        tc = "1d"

    now = _utc_now_iso()
    ch = await Challenge.create(
        from_user_id=my_id,
        to_user_id=to_user_id,
        time_control=tc,
        color_pref=color_pref,
        rated=1 if wants_rated else 0,
        status="pending",
        table_id="",
        created_at=now,
    )
    notif = await Notification.create(
        user_id=to_user_id,
        type="defy",
        ref_id=ch.id,
        read=0,
        created_at=now,
    )
    await _deliver_notification_if_eligible(to_user_id, notif)
    return json.dumps(
        {"ok": True, "id": ch.id, "time_control": tc, "rated": wants_rated, "target_online": target_online},
        ensure_ascii=False,
    ).encode("utf-8")


@app.post("/api/challenges/<challenge_id:int>/respond", content_type="application/json; charset=utf-8")
async def api_respond_challenge(challenge_id: int):
    await _ensure_db()
    logged_user = await app.current_user()
    if not (logged_user and logged_user.get("id")):
        return json.dumps({"ok": False, "error": "auth_required"}).encode("utf-8")
    my_id = int(logged_user["id"])
    action = str(app.form.get("action", "") or "").strip().lower()
    if action not in ("accept", "decline"):
        return json.dumps({"ok": False, "error": "invalid_action"}).encode("utf-8")

    ch = await Challenge.get(challenge_id)
    if ch is None or ch.to_user_id != my_id:
        return json.dumps({"ok": False, "error": "not_found"}).encode("utf-8")
    if ch.status != "pending":
        return json.dumps(
            {"ok": True, "status": ch.status, "table_id": ch.table_id or "", "url": f"/lounge?table={ch.table_id}" if ch.table_id else ""}
        ).encode("utf-8")

    # Mark matching defy notification(s) as read
    notifs = await Notification.filter(user_id=my_id, type="defy", ref_id=ch.id)
    for n in notifs:
        if not n.read:
            await n.update(read=1)

    now = _utc_now_iso()
    if action == "decline":
        await ch.update(status="declined")
        resp_notif = await Notification.create(
            user_id=ch.from_user_id,
            type="defy_declined",
            ref_id=ch.id,
            read=0,
            created_at=now,
        )
        await _deliver_notification_if_eligible(ch.from_user_id, resp_notif)
        return json.dumps({"ok": True, "status": "declined"}).encode("utf-8")

    # Accept: create LoungeTable with both players seated
    challenger = await User.get(ch.from_user_id)
    opponent = await User.get(my_id)
    if challenger is None or opponent is None:
        return json.dumps({"ok": False, "error": "user_not_found"}).encode("utf-8")
    _, countries_by_code = await _get_countries()
    table = await lounge_manager.create_challenge_table(
        challenger_info=_build_user_public_info(challenger, countries_by_code),
        opponent_info=_build_user_public_info(opponent, countries_by_code),
        time_control=ch.time_control,
        color_pref=ch.color_pref,
        rated=bool(ch.rated),
    )
    await ch.update(status="accepted", table_id=table.id)
    resp_notif = await Notification.create(
        user_id=ch.from_user_id,
        type="defy_accepted",
        ref_id=ch.id,
        read=0,
        created_at=now,
    )
    await _deliver_notification_if_eligible(ch.from_user_id, resp_notif)
    return json.dumps(
        {"ok": True, "status": "accepted", "table_id": table.id, "url": f"/lounge?table={table.id}"},
        ensure_ascii=False,
    ).encode("utf-8")


@app.get("/api/notifications", content_type="application/json; charset=utf-8")
async def api_notifications_list():
    await _ensure_db()
    logged_user = await app.current_user()
    if not (logged_user and logged_user.get("id")):
        return b'{"ok":false,"unread_count":0,"playing_timed":false,"items":[]}'
    my_id = int(logged_user["id"])
    rows = await Notification.filter(user_id=my_id)
    rows.sort(key=lambda r: r.id, reverse=True)
    unread_count = sum(1 for r in rows if not r.read)
    items = await _hydrate_notifications(rows[:30])
    playing_timed = lounge_manager.is_playing_timed(my_id)
    return json.dumps(
        {"ok": True, "unread_count": unread_count, "playing_timed": playing_timed, "items": items},
        ensure_ascii=False,
    ).encode("utf-8")


@app.post("/api/notifications/<notif_id:int>/read", content_type="application/json; charset=utf-8")
async def api_notification_read(notif_id: int):
    await _ensure_db()
    logged_user = await app.current_user()
    if not (logged_user and logged_user.get("id")):
        return b'{"ok":false}'
    my_id = int(logged_user["id"])
    rec = await Notification.get(notif_id)
    if rec is not None and rec.user_id == my_id and not rec.read:
        await rec.update(read=1)
    unread = await _unread_notifications_for(my_id)
    return json.dumps({"ok": True, "unread_count": len(unread)}).encode("utf-8")


@app.post("/api/notifications/read-all", content_type="application/json; charset=utf-8")
async def api_notifications_read_all():
    await _ensure_db()
    logged_user = await app.current_user()
    if not (logged_user and logged_user.get("id")):
        return b'{"ok":false}'
    my_id = int(logged_user["id"])
    await db.execute("UPDATE notifications SET read = 1 WHERE user_id = ? AND read = 0", (my_id,))
    return b'{"ok":true,"unread_count":0}'


@app.post("/api/ping", content_type="application/json; charset=utf-8")
async def api_ping():
    await _ensure_db()
    logged_user = await app.current_user()
    if logged_user and logged_user.get("id"):
        uid = int(logged_user["id"])
        await _record_user_seen(uid, force=True)
        playing_timed = lounge_manager.is_playing_timed(uid)
        unread = await _unread_notifications_for(uid)
        pending = [] if (playing_timed or not unread) else await _hydrate_notifications(unread[:10])
        return json.dumps(
            {
                "ok": True,
                "unread_count": len(unread),
                "playing_timed": playing_timed,
                "pending": pending,
            },
            ensure_ascii=False,
        ).encode("utf-8")
    return b'{"ok":false,"unread_count":0,"playing_timed":false,"pending":[]}'


@app.get("/api/lounge/games", content_type="application/json; charset=utf-8")
async def lounge_games_list():
    await _ensure_db()
    games = await lounge_manager.list_recent_games(limit=30)
    return json.dumps(games, ensure_ascii=False).encode("utf-8")


@app.get("/api/lounge/games/<game_id:int>", content_type="application/json; charset=utf-8")
async def lounge_game_detail(game_id: int):
    await _ensure_db()
    game = await lounge_manager.get_saved_game(game_id)
    if game is None:
        return json.dumps({"error": "not_found"}).encode("utf-8")
    return json.dumps(game, ensure_ascii=False).encode("utf-8")


@app.websocket("/ws/lounge")
async def ws_lounge(ws: WebSocket):
    await _ensure_db()
    await ws.accept()
    lang = _current_lang()
    logged_user, session_user = await _resolve_session_user(lang)
    if logged_user:
        player_key = f"user:{logged_user['id']}"
    else:
        player_key = f"guest:{session_user['guest_num']}"

    conn = await lounge_manager.connect(
        ws=ws,
        player_key=player_key,
        name=str(session_user["fullname"]),
        nickname=str(session_user["nickname"]),
        is_guest=bool(session_user["is_guest"]),
        avatar_src=str(session_user.get("avatar_src") or ""),
        country_code=str(session_user.get("country_code") or ""),
        country_name=str(session_user.get("country_name") or ""),
        country_flag_svg=str(session_user.get("country_flag_svg") or ""),
        elo=session_user.get("elo"),
    )
    try:
        while True:
            msg = await ws.receive_json()
            if isinstance(msg, dict) and msg:
                await lounge_manager.handle_message(conn, msg)
    except WSDisconnection:
        pass
    finally:
        await lounge_manager.disconnect(conn)


@app.get("/contents")
async def contents_redirect():
    await app.redirect("/lounge")
    return b""


@app.get("/about")
async def about():
    return await _render_page("about.html")


@app.get("/register")
async def register_form():
    await _ensure_db()
    if await app.current_user():
        await app.redirect("/")
        return b""
    countries, by_code = await _get_countries()
    flags_map = {c.code: c.flag_svg for c in countries}
    default_country = by_code.get(DEFAULT_COUNTRY_CODE)
    return await _render_page(
        "register.html",
        country_options_html=_build_country_options_html(countries, DEFAULT_COUNTRY_CODE),
        countries_flags_json=json.dumps(flags_map),
        selected_flag_svg=default_country.flag_svg if default_country else "",
        avatar_picker_html=_build_avatar_picker_html(DEFAULT_AVATAR),
        selected_avatar=DEFAULT_AVATAR,
        selected_avatar_src=resolve_avatar_src(DEFAULT_AVATAR),
        default_elo=DEFAULT_ELO,
    )


@app.post("/register")
@app.csrf_protect(redirect_to="/register", failure_msg="Invalid or missing CSRF token.")
async def register_submit():
    await _ensure_db()
    if await app.current_user():
        await app.redirect("/")
        return b""

    lang = _current_lang()
    theme = _current_theme()
    board_theme = _current_board_theme()
    sound_enabled = _current_sound()
    sound_flag = "1" if sound_enabled else "0"
    _, by_code = await _get_countries()

    fullname = str(app.form.get("fullname", "") or "").strip()
    nickname = str(app.form.get("nickname", "") or "").strip()
    email = str(app.form.get("email", "") or "").strip().lower()
    password = str(app.form.get("password", "") or "")
    confirm_password = str(app.form.get("confirm_password", "") or "")
    country_code = str(app.form.get("country_code", DEFAULT_COUNTRY_CODE) or DEFAULT_COUNTRY_CODE).strip().upper()
    if country_code not in by_code:
        country_code = DEFAULT_COUNTRY_CODE
    avatar_val = str(app.form.get("avatar", DEFAULT_AVATAR) or DEFAULT_AVATAR).strip()
    if not is_valid_avatar(avatar_val):
        avatar_val = DEFAULT_AVATAR

    if not (fullname and nickname and email and password and confirm_password):
        await app.flash(translate(lang, "flash_all_required"), "error")
        await app.redirect("/register")
        return b""

    if "@" not in email or "." not in email.split("@")[-1]:
        await app.flash(translate(lang, "flash_invalid_email"), "error")
        await app.redirect("/register")
        return b""

    if len(password) < 4:
        await app.flash(translate(lang, "flash_password_short"), "error")
        await app.redirect("/register")
        return b""

    if password != confirm_password:
        await app.flash(translate(lang, "flash_password_mismatch"), "error")
        await app.redirect("/register")
        return b""

    if await User.filter(nickname=nickname):
        await app.flash(translate(lang, "flash_nickname_taken"), "error")
        await app.redirect("/register")
        return b""

    if await User.filter(email=email):
        await app.flash(translate(lang, "flash_email_taken"), "error")
        await app.redirect("/register")
        return b""

    try:
        record = await User.create(
            fullname=fullname,
            nickname=nickname,
            email=email,
            role="user",
            password_hash=hash_password(password),
            elo=DEFAULT_ELO,
            country_code=country_code,
            avatar=avatar_val,
            pref_lang=lang,
            pref_theme=theme,
            pref_board_theme=board_theme,
            pref_sound=sound_flag,
        )
    except Exception as exc:
        await app.flash(translate(lang, "flash_user_create_err", err=exc), "error")
        await app.redirect("/register")
        return b""

    await app.login({
        "id": record.id,
        "fullname": record.fullname,
        "nickname": record.nickname,
        "email": record.email,
        "role": record.role,
    })
    await _record_user_login(record.id)
    app.session["lang"] = lang
    app.session["theme"] = theme
    app.session["board_theme"] = board_theme
    app.session["sound"] = sound_enabled
    _set_pref_cookie(COOKIE_LANG, lang)
    _set_pref_cookie(COOKIE_THEME, theme)
    _set_pref_cookie(COOKIE_BOARD_THEME, board_theme)
    _set_pref_cookie(COOKIE_SOUND, sound_flag)

    await app.flash(translate(lang, "flash_registered", clubname=CLUB_NAME, name=record.fullname), "success")
    await app.redirect("/")
    return b""


@app.get("/profile")
async def profile_page():
    await _ensure_db()
    logged_user = await app.current_user()
    if not logged_user or not logged_user.get("id"):
        await app.redirect("/")
        return b""
    record = await User.get(logged_user["id"])
    if record is None:
        await app.redirect("/")
        return b""
    countries, by_code = await _get_countries()
    cc = record.country_code if (record.country_code and record.country_code in by_code) else DEFAULT_COUNTRY_CODE
    av = record.avatar if is_valid_avatar(record.avatar) else DEFAULT_AVATAR
    flags_map = {c.code: c.flag_svg for c in countries}
    selected_country = by_code.get(cc)
    return await _render_page(
        "profile.html",
        profile_fullname=html.escape(record.fullname),
        profile_nickname=html.escape(record.nickname),
        profile_email=html.escape(record.email),
        profile_elo=int(record.elo) if record.elo is not None else DEFAULT_ELO,
        country_options_html=_build_country_options_html(countries, cc),
        countries_flags_json=json.dumps(flags_map),
        selected_flag_svg=selected_country.flag_svg if selected_country else "",
        avatar_picker_html=_build_avatar_picker_html(av),
        selected_avatar=html.escape(av),
        selected_avatar_src=resolve_avatar_src(av),
    )


@app.post("/profile")
@app.csrf_protect(redirect_to="/profile", failure_msg="Invalid or missing CSRF token.")
async def profile_update():
    await _ensure_db()
    lang = _current_lang()
    logged_user = await app.current_user()
    if not logged_user or not logged_user.get("id"):
        await app.redirect("/")
        return b""
    record = await User.get(logged_user["id"])
    if record is None:
        await app.redirect("/")
        return b""

    _, by_code = await _get_countries()
    fullname = str(app.form.get("fullname", "") or "").strip()
    country_code = str(app.form.get("country_code", DEFAULT_COUNTRY_CODE) or DEFAULT_COUNTRY_CODE).strip().upper()
    if country_code not in by_code:
        country_code = DEFAULT_COUNTRY_CODE
    avatar_val = str(app.form.get("avatar", record.avatar or DEFAULT_AVATAR) or DEFAULT_AVATAR).strip()
    if not is_valid_avatar(avatar_val):
        avatar_val = record.avatar or DEFAULT_AVATAR

    if not fullname:
        await app.flash(translate(lang, "flash_all_required"), "error")
        await app.redirect("/profile")
        return b""

    await record.update(fullname=fullname, country_code=country_code, avatar=avatar_val)
    # Refresh session user's fullname
    await app.login({
        "id": record.id,
        "fullname": record.fullname,
        "nickname": record.nickname,
        "email": record.email,
        "role": record.role,
    })
    app.session["lang"] = lang
    app.session["theme"] = _current_theme()
    app.session["board_theme"] = _current_board_theme()
    await app.flash(translate(lang, "flash_profile_saved"), "success")
    await app.redirect("/profile")
    return b""


@app.post("/login")
@app.csrf_protect(redirect_to="/", failure_msg="Invalid or missing CSRF token.")
async def login():
    await _ensure_db()
    lang = _current_lang()
    theme = _current_theme()
    board_theme = _current_board_theme()
    sound_enabled = _current_sound()
    identifier = str(app.form.get("identifier", "") or "").strip()
    password = str(app.form.get("password", "") or "")
    matches = await User.filter(email=identifier)
    if not matches:
        matches = await User.filter(nickname=identifier)
    record = matches[0] if matches else None

    if record and verify_password(password, record.password_hash):
        await app.login({
            "id": record.id,
            "fullname": record.fullname,
            "nickname": record.nickname,
            "email": record.email,
            "role": record.role,
        })
        await _record_user_login(record.id)
        # Apply saved DB preferences; seed any unset DB preference from current session
        updates: dict[str, str] = {}
        if record.pref_lang and record.pref_lang in SUPPORTED_LANGS:
            lang = record.pref_lang
        else:
            updates["pref_lang"] = lang

        if record.pref_theme and record.pref_theme in SUPPORTED_THEMES:
            theme = record.pref_theme
        else:
            updates["pref_theme"] = theme

        if record.pref_board_theme and record.pref_board_theme in SUPPORTED_BOARD_THEMES:
            board_theme = record.pref_board_theme
        else:
            updates["pref_board_theme"] = board_theme

        if record.pref_sound in ("0", "1"):
            sound_enabled = record.pref_sound == "1"
        else:
            updates["pref_sound"] = "1" if sound_enabled else "0"

        if updates:
            await record.update(**updates)

        app.session["lang"] = lang
        app.session["theme"] = theme
        app.session["board_theme"] = board_theme
        app.session["sound"] = sound_enabled
        _set_pref_cookie(COOKIE_LANG, lang)
        _set_pref_cookie(COOKIE_THEME, theme)
        _set_pref_cookie(COOKIE_BOARD_THEME, board_theme)
        _set_pref_cookie(COOKIE_SOUND, "1" if sound_enabled else "0")

        await app.flash(translate(lang, "flash_welcome", name=record.fullname), "success")
        await app.redirect("/")
        return b""

    await app.flash(translate(lang, "flash_invalid_login"), "error")
    await app.redirect("/")
    return b""


@app.get("/logout")
async def logout():
    await _ensure_db()
    lang = _current_lang()
    theme = _current_theme()
    board_theme = _current_board_theme()
    sound_enabled = _current_sound()
    logged_user = await app.current_user()
    if logged_user and logged_user.get("id"):
        await _record_user_logout(int(logged_user["id"]))
    await app.logout()
    # Preserve user's language, UI theme, board look, and sound setting across logout
    app.session["lang"] = lang
    app.session["theme"] = theme
    app.session["board_theme"] = board_theme
    app.session["sound"] = sound_enabled
    await app.flash(translate(lang, "flash_signed_out"), "info")
    await app.redirect("/")
    return b""


# ---------------------------------------------------------------------------
# Users Management (Admin Only)
# ---------------------------------------------------------------------------


@app.get("/users")
@app.roles_required("admin", redirect_to="/", failure_msg="Administrator access required.", forbidden_msg="Administrator access required.")
async def users_list():
    await _ensure_db()
    lang = _current_lang()
    user = (await app.current_user()) or {}
    csrf = html.escape(str(app.session.get("csrf_token", "")))
    all_users = await User.all(order_by="id")
    all_access = {a.user_id: a for a in await UserAccess.all()}
    ws_online_ids = lounge_manager.online_user_ids()
    now_utc = datetime.datetime.now(datetime.timezone.utc)
    _, countries_by_code = await _get_countries()
    default_country = countries_by_code.get(DEFAULT_COUNTRY_CODE)
    edit_lbl = html.escape(translate(lang, "users_edit_btn"))
    del_lbl = html.escape(translate(lang, "users_delete_btn"))

    rows = []
    for u in all_users:
        del_btn = ""
        if u.id != user.get("id"):
            del_btn = (
                f'<form method="POST" action="/users/{u.id}/delete" style="display:inline;margin:0;">'
                f'<input type="hidden" name="csrf_token" value="{csrf}">'
                f'<button type="submit" class="btn btn-danger btn-sm">{del_lbl}</button>'
                f"</form>"
            )
        actions_cell = (
            f'<td><div class="actions">'
            f'<a class="btn btn-accent btn-sm" href="/users/{u.id}/edit">{edit_lbl}</a>'
            f"{del_btn}"
            f"</div></td>"
        )
        c_obj = countries_by_code.get(u.country_code or DEFAULT_COUNTRY_CODE) or default_country
        flag_html = c_obj.flag_svg if c_obj else ""
        c_code = html.escape(c_obj.code if c_obj else DEFAULT_COUNTRY_CODE)
        c_name = html.escape(c_obj.name if c_obj else "International")
        av_src = resolve_avatar_src(u.avatar)
        elo_val = int(u.elo) if u.elo is not None else DEFAULT_ELO
        member_since = html.escape(str(u.member_since or ""))
        access = all_access.get(u.id)
        is_online = _is_user_online(access, ws_online_ids, u.id, now_utc=now_utc)
        online_badge = render_online_badge_html(is_online, lang, access)
        rows.append(
            f"<tr>"
            f"<td>{u.id}</td>"
            f'<td><span class="user-cell-inline"><img class="avatar-sm" src="{av_src}" alt=""> {html.escape(u.fullname)}</span></td>'
            f"<td><code>{html.escape(u.nickname)}</code></td>"
            f"<td>{html.escape(u.email)}</td>"
            f'<td><span class="country-badge" title="{c_name}">{flag_html} {c_code}</span></td>'
            f"<td><strong>{elo_val}</strong></td>"
            f'<td><span class="oxi-badge">{html.escape(u.role)}</span></td>'
            f'<td style="white-space:nowrap;">{member_since}</td>'
            f'<td style="text-align:center;">{online_badge}</td>'
            f"{actions_cell}"
            f"</tr>"
        )
    return await _render_page("users.html", users_rows_html="".join(rows))


@app.post("/users/create")
@app.roles_required("admin", redirect_to="/", failure_msg="Administrator access required.", forbidden_msg="Administrator access required.")
@app.csrf_protect(redirect_to="/users", failure_msg="Invalid or missing CSRF token.")
async def users_create():
    await _ensure_db()
    lang = _current_lang()
    fullname = str(app.form.get("fullname", "") or "").strip()
    nickname = str(app.form.get("nickname", "") or "").strip()
    email = str(app.form.get("email", "") or "").strip()
    role = str(app.form.get("role", "user") or "user").strip()
    password = str(app.form.get("password", "") or "")
    if role not in ("user", "admin"):
        role = "user"
    if not (fullname and nickname and email and password):
        await app.flash(translate(lang, "flash_all_required"), "error")
        await app.redirect("/users")
        return b""
    try:
        await User.create(
            fullname=fullname,
            nickname=nickname,
            email=email,
            role=role,
            password_hash=hash_password(password),
        )
        await app.flash(translate(lang, "flash_user_created", nickname=nickname), "success")
    except Exception as exc:
        await app.flash(translate(lang, "flash_user_create_err", err=exc), "error")
    await app.redirect("/users")
    return b""


@app.get("/users/<user_id:int>/edit")
@app.roles_required("admin", redirect_to="/", failure_msg="Administrator access required.", forbidden_msg="Administrator access required.")
async def users_edit_form(user_id: int):
    await _ensure_db()
    lang = _current_lang()
    target = await User.get(user_id)
    if target is None:
        await app.flash(translate(lang, "flash_user_not_found"), "error")
        await app.redirect("/users")
        return b""
    countries, by_code = await _get_countries()
    cc = target.country_code if (target.country_code and target.country_code in by_code) else DEFAULT_COUNTRY_CODE
    av = target.avatar if is_valid_avatar(target.avatar) else DEFAULT_AVATAR
    flags_map = {c.code: c.flag_svg for c in countries}
    selected_country = by_code.get(cc)
    return await _render_page(
        "user_edit.html",
        target_id=target.id,
        target_fullname=html.escape(target.fullname),
        target_nickname=html.escape(target.nickname),
        target_email=html.escape(target.email),
        sel_user="selected" if target.role == "user" else "",
        sel_admin="selected" if target.role == "admin" else "",
        country_options_html=_build_country_options_html(countries, cc),
        countries_flags_json=json.dumps(flags_map),
        selected_flag_svg=selected_country.flag_svg if selected_country else "",
        avatar_picker_html=_build_avatar_picker_html(av),
        selected_avatar=html.escape(av),
        selected_avatar_src=resolve_avatar_src(av),
    )


@app.post("/users/<user_id:int>/edit")
@app.roles_required("admin", redirect_to="/", failure_msg="Administrator access required.", forbidden_msg="Administrator access required.")
@app.csrf_protect(redirect_to="/users", failure_msg="Invalid or missing CSRF token.")
async def users_edit_save(user_id: int):
    await _ensure_db()
    lang = _current_lang()
    target = await User.get(user_id)
    if target is None:
        await app.flash(translate(lang, "flash_user_not_found"), "error")
        await app.redirect("/users")
        return b""
    _, by_code = await _get_countries()
    cc = str(app.form.get("country_code", target.country_code or DEFAULT_COUNTRY_CODE) or DEFAULT_COUNTRY_CODE).strip().upper()
    if cc not in by_code:
        cc = target.country_code or DEFAULT_COUNTRY_CODE
    av = str(app.form.get("avatar", target.avatar or DEFAULT_AVATAR) or DEFAULT_AVATAR).strip()
    if not is_valid_avatar(av):
        av = target.avatar or DEFAULT_AVATAR
    updates = {
        "fullname": str(app.form.get("fullname", target.fullname) or "").strip() or target.fullname,
        "nickname": str(app.form.get("nickname", target.nickname) or "").strip() or target.nickname,
        "email": str(app.form.get("email", target.email) or "").strip() or target.email,
        "role": str(app.form.get("role", target.role) or target.role).strip(),
        "country_code": cc,
        "avatar": av,
    }
    if updates["role"] not in ("user", "admin"):
        updates["role"] = target.role
    new_pw = str(app.form.get("password", "") or "")
    if new_pw:
        updates["password_hash"] = hash_password(new_pw)
    try:
        await target.update(**updates)
        await app.flash(translate(lang, "flash_user_updated", nickname=updates["nickname"]), "success")
    except Exception as exc:
        await app.flash(translate(lang, "flash_user_update_err", err=exc), "error")
    await app.redirect("/users")
    return b""


@app.post("/users/<user_id:int>/delete")
@app.roles_required("admin", redirect_to="/", failure_msg="Administrator access required.", forbidden_msg="Administrator access required.")
@app.csrf_protect(redirect_to="/users", failure_msg="Invalid or missing CSRF token.")
async def users_delete(user_id: int):
    await _ensure_db()
    lang = _current_lang()
    me = (await app.current_user()) or {}
    if me.get("id") == user_id:
        await app.flash(translate(lang, "flash_cant_delete_self"), "warning")
        await app.redirect("/users")
        return b""
    target = await User.get(user_id)
    if target is not None:
        access_rec = await UserAccess.get(user_id)
        if access_rec is not None:
            await access_rec.delete()
        _last_touch_mono.pop(user_id, None)
        await target.delete()
        await app.flash(translate(lang, "flash_user_deleted", nickname=target.nickname), "warning")
    await app.redirect("/users")
    return b""


app.set_next(static_app)
