# -*- coding: utf-8 -*-
"""Main OxiApp entry point for chessclub."""

import html
from pathlib import Path

from oxi.auth_backends import hash_password, verify_password
from oxi.model import Field, OxiDB, OxiModel
from oxi.oxiapp import OxiApp
from oxi.static import static_app

BASE_DIR = Path(__file__).resolve().parent
app = OxiApp("chessclub", template_dir=str(BASE_DIR / "templates"))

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


_db_ready = False


async def _ensure_db() -> None:
    global _db_ready
    if _db_ready:
        return
    await User.create_table()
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
            f'<span>{msg}</span>'
            f'<button type="button" class="flash-close" aria-label="Dismiss" onclick="this.parentElement.remove()">&times;</button>'
            f'</div>'
        )
    return '<div class="oxi-container" style="flex:0 0 auto;padding-bottom:0;">' + "".join(items) + "</div>"


async def _render_page(template_name: str, **context):
    await _ensure_db()
    user = await app.current_user()
    is_admin = bool(user and user.get("role") == "admin")
    context.setdefault("version", app.version)
    context.setdefault("current_user", user)
    context.setdefault("is_admin", is_admin)
    context.setdefault("csrf_token", html.escape(str(app.session.get("csrf_token", ""))))
    context.setdefault("flashes_html", await _render_flashes())
    return await app.render(template_name, **context)


# ---------------------------------------------------------------------------
# Public Pages & Authentication
# ---------------------------------------------------------------------------


@app.get("/")
async def home():
    return await _render_page("index.html")


@app.get("/contents")
async def contents():
    return await _render_page("contents.html")


@app.get("/about")
async def about():
    return await _render_page("about.html")


@app.post("/login")
@app.csrf_protect(redirect_to="/", failure_msg="Invalid or missing CSRF token.")
async def login():
    await _ensure_db()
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
        await app.flash(f"Welcome, {record.fullname}!", "success")
        await app.redirect("/")
        return b""

    await app.flash("Invalid email/nickname or password.", "error")
    await app.redirect("/")
    return b""


@app.get("/logout")
async def logout():
    await app.logout()
    await app.flash("You have been signed out.", "info")
    await app.redirect("/")
    return b""


# ---------------------------------------------------------------------------
# Users View (logged-in) & Edit/Create/Delete (admin only)
# ---------------------------------------------------------------------------


@app.get("/users")
@app.login_required(redirect_to="/", failure_msg="Please sign in to view users.")
async def users_list():
    await _ensure_db()
    user = (await app.current_user()) or {}
    is_admin = user.get("role") == "admin"
    csrf = html.escape(str(app.session.get("csrf_token", "")))
    all_users = await User.all(order_by="id")

    rows = []
    for u in all_users:
        actions_cell = ""
        if is_admin:
            del_btn = ""
            if u.id != user.get("id"):
                del_btn = (
                    f'<form method="POST" action="/users/{u.id}/delete" style="display:inline;margin:0;">'
                    f'<input type="hidden" name="csrf_token" value="{csrf}">'
                    f'<button type="submit" class="btn btn-danger btn-sm">Delete</button>'
                    f"</form>"
                )
            actions_cell = (
                f'<td><div class="actions">'
                f'<a class="btn btn-accent btn-sm" href="/users/{u.id}/edit">Edit</a>'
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
@app.roles_required("admin", redirect_to="/users", failure_msg="Sign in required.", forbidden_msg="Admins only.")
@app.csrf_protect(redirect_to="/users", failure_msg="Invalid or missing CSRF token.")
async def users_create():
    await _ensure_db()
    fullname = str(app.form.get("fullname", "") or "").strip()
    nickname = str(app.form.get("nickname", "") or "").strip()
    email = str(app.form.get("email", "") or "").strip()
    role = str(app.form.get("role", "user") or "user").strip()
    password = str(app.form.get("password", "") or "")
    if role not in ("user", "admin"):
        role = "user"
    if not (fullname and nickname and email and password):
        await app.flash("All fields are required.", "error")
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
        await app.flash(f"User '{nickname}' created.", "success")
    except Exception as exc:
        await app.flash(f"Could not create user: {exc}", "error")
    await app.redirect("/users")
    return b""


@app.get("/users/<user_id:int>/edit")
@app.roles_required("admin", redirect_to="/users", failure_msg="Sign in required.", forbidden_msg="Admins only.")
async def users_edit_form(user_id: int):
    await _ensure_db()
    target = await User.get(user_id)
    if target is None:
        await app.flash("User not found.", "error")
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
@app.roles_required("admin", redirect_to="/users", failure_msg="Sign in required.", forbidden_msg="Admins only.")
@app.csrf_protect(redirect_to="/users", failure_msg="Invalid or missing CSRF token.")
async def users_edit_save(user_id: int):
    await _ensure_db()
    target = await User.get(user_id)
    if target is None:
        await app.flash("User not found.", "error")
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
        await app.flash(f"Updated user '{updates['nickname']}'.", "success")
    except Exception as exc:
        await app.flash(f"Could not update user: {exc}", "error")
    await app.redirect("/users")
    return b""


@app.post("/users/<user_id:int>/delete")
@app.roles_required("admin", redirect_to="/users", failure_msg="Sign in required.", forbidden_msg="Admins only.")
@app.csrf_protect(redirect_to="/users", failure_msg="Invalid or missing CSRF token.")
async def users_delete(user_id: int):
    await _ensure_db()
    me = (await app.current_user()) or {}
    if me.get("id") == user_id:
        await app.flash("You cannot delete your own active account.", "warning")
        await app.redirect("/users")
        return b""
    target = await User.get(user_id)
    if target is not None:
        await target.delete()
        await app.flash(f"Deleted user '{target.nickname}'.", "warning")
    await app.redirect("/users")
    return b""


app.set_next(static_app)
