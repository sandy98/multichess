# -*- coding: utf-8 -*-
"""Main OxiApp entry point for chessclub."""

import html
import json
import random
import time
from pathlib import Path

from i18n import DEFAULT_LANG, SUPPORTED_LANGS, get_bundle, normalize_lang, translate
from lounge import LoungeManager, make_saved_game_model
from oxi.auth_backends import hash_password, verify_password
from oxi.model import Field, OxiDB, OxiModel
from oxi.oxiapp import OxiApp
from oxi.static import static_app
from oxi.tina.websocket import WebSocket, WSDisconnection

BASE_DIR = Path(__file__).resolve().parent
GAMES_DIR = BASE_DIR.parent / "games"
CLUB_NAME = "4Knights"
ASSET_VERSION = str(int(time.time()))
app = OxiApp("chessclub", template_dir=str(BASE_DIR / "templates"))

SUPPORTED_THEMES = ("chessy-light", "chessy-dark")
DEFAULT_THEME = "chessy-light"
THEME_NAV_COLORS = {
    "chessy-light": {"bg": "#5c381e", "fg": "#fffdf8", "sel": "#f0d9b5"},
    "chessy-dark": {"bg": "#1d1814", "fg": "#efe7da", "sel": "#c79a4b"},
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


SavedGame = make_saved_game_model(db)
lounge_manager = LoungeManager(SavedGame)


_db_ready = False


async def _ensure_db() -> None:
    global _db_ready
    if _db_ready:
        return
    await User.create_table()
    await SavedGame.create_table()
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
    lounge_manager.start_background_tasks()


@app.on_shutdown
async def _shutdown() -> None:
    await lounge_manager.stop_background_tasks()


# ---------------------------------------------------------------------------
# Session Preferences (Language, Theme, Guest Identity)
# ---------------------------------------------------------------------------


def _current_lang() -> str:
    lang = normalize_lang(app.session.get("lang", DEFAULT_LANG))
    if app.session.get("lang") != lang:
        app.session["lang"] = lang
    return lang


def _current_theme() -> str:
    theme = str(app.session.get("theme", DEFAULT_THEME) or DEFAULT_THEME)
    if theme not in SUPPORTED_THEMES:
        theme = DEFAULT_THEME
    if app.session.get("theme") != theme:
        app.session["theme"] = theme
    return theme


def _ensure_guest_number() -> str:
    num = app.session.get("guest_num")
    if not num:
        num = f"{random.randint(1, 999):03d}"
        app.session["guest_num"] = num
    return str(num)


async def _resolve_session_user(lang: str) -> tuple[dict | None, dict]:
    """Return (logged_in_user_or_none, session_user_dict).

    Every session always has an active user: either the logged-in account or
    a persistent Guest/Invitado/Ospite 001..999 identity.
    """
    logged_user = await app.current_user()
    if logged_user:
        session_user = dict(logged_user)
        session_user["is_guest"] = False
        return logged_user, session_user

    guest_num = _ensure_guest_number()
    prefix = translate(lang, "guest_prefix")
    guest_name = f"{prefix} {guest_num}"
    session_user = {
        "id": None,
        "fullname": guest_name,
        "nickname": f"guest_{guest_num}",
        "email": "",
        "role": "guest",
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
    logged_user, session_user = await _resolve_session_user(lang)
    is_admin = bool(logged_user and logged_user.get("role") == "admin")
    bundle = get_bundle(lang, clubname=CLUB_NAME)

    context.setdefault("clubname", CLUB_NAME)
    context.setdefault("asset_v", ASSET_VERSION)
    context.setdefault("version", app.version)
    context.setdefault("current_user", logged_user)
    context.setdefault("session_user", session_user)
    context.setdefault("is_authenticated", logged_user is not None)
    context.setdefault("is_admin", is_admin)
    context.setdefault("lang", lang)
    context.setdefault("sel_lang_en", "selected" if lang == "en" else "")
    context.setdefault("sel_lang_es", "selected" if lang == "es" else "")
    context.setdefault("sel_lang_it", "selected" if lang == "it" else "")
    nav_palette = THEME_NAV_COLORS[theme]
    context.setdefault("theme", theme)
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
# Preference Endpoints (Language & Theme)
# ---------------------------------------------------------------------------


@app.get("/set-lang/<lang>")
async def set_lang(lang: str):
    code = normalize_lang(lang)
    if code in SUPPORTED_LANGS:
        app.session["lang"] = code
    return b"ok"


@app.get("/set-theme/<theme>")
async def set_theme(theme: str):
    if theme in SUPPORTED_THEMES:
        app.session["theme"] = theme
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


@app.get("/api/library/collections")
async def library_collections():
    items = []
    if GAMES_DIR.is_dir():
        for p in sorted(GAMES_DIR.glob("*.pgn"), key=lambda x: x.name.lower()):
            title = p.stem.replace("-", " ").replace("_", " ").title()
            items.append({"file": p.name, "title": title})
    return json.dumps(items).encode("utf-8")


@app.get("/api/library/pgn/<filename>")
async def library_pgn_file(filename: str):
    if (
        not filename.endswith(".pgn")
        or "/" in filename
        or "\\" in filename
        or ".." in filename
    ):
        return b""
    target = (GAMES_DIR / filename).resolve()
    if not target.is_file() or target.parent != GAMES_DIR.resolve():
        return b""
    return target.read_bytes()


@app.get("/lounge")
async def lounge():
    table_param = str(app.form.get("table", "") or "").strip()
    return await _render_page("lounge.html", initial_table_id=html.escape(table_param))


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


@app.post("/login")
@app.csrf_protect(redirect_to="/", failure_msg="Invalid or missing CSRF token.")
async def login():
    await _ensure_db()
    lang = _current_lang()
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
        await app.flash(translate(lang, "flash_welcome", name=record.fullname), "success")
        await app.redirect("/")
        return b""

    await app.flash(translate(lang, "flash_invalid_login"), "error")
    await app.redirect("/")
    return b""


@app.get("/logout")
async def logout():
    lang = _current_lang()
    theme = _current_theme()
    await app.logout()
    # Preserve user's language and theme preferences across logout
    app.session["lang"] = lang
    app.session["theme"] = theme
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
        rows.append(
            f"<tr>"
            f"<td>{u.id}</td>"
            f"<td>{html.escape(u.fullname)}</td>"
            f"<td><code>{html.escape(u.nickname)}</code></td>"
            f"<td>{html.escape(u.email)}</td>"
            f'<td><span class="oxi-badge">{html.escape(u.role)}</span></td>'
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
    return await _render_page(
        "user_edit.html",
        target_id=target.id,
        target_fullname=html.escape(target.fullname),
        target_nickname=html.escape(target.nickname),
        target_email=html.escape(target.email),
        sel_user="selected" if target.role == "user" else "",
        sel_admin="selected" if target.role == "admin" else "",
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
    updates = {
        "fullname": str(app.form.get("fullname", target.fullname) or "").strip() or target.fullname,
        "nickname": str(app.form.get("nickname", target.nickname) or "").strip() or target.nickname,
        "email": str(app.form.get("email", target.email) or "").strip() or target.email,
        "role": str(app.form.get("role", target.role) or target.role).strip(),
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
        await target.delete()
        await app.flash(translate(lang, "flash_user_deleted", nickname=target.nickname), "warning")
    await app.redirect("/users")
    return b""


app.set_next(static_app)
