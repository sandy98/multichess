# -*- coding: utf-8 -*-
"""Play Lounge real-time engine, WebSocket room hub, clocks, chat, and game persistence."""

from __future__ import annotations

import asyncio
from collections import deque
from dataclasses import dataclass, field
import datetime
import json
import random
import secrets
import time
from typing import Any

from oxi.model import Field, OxiModel
from oxi.tina.websocket import WebSocket, WSDisconnection

from elo import MIN_RATED_PLIES, calculate_fide_game_elo

DEFAULT_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"

# Time control presets: code -> (base_seconds, increment_seconds)
TIME_CONTROLS: dict[str, tuple[int, int]] = {
    "1+0": (60, 0),
    "3+0": (180, 0),
    "3+2": (180, 2),
    "5+0": (300, 0),
    "5+3": (300, 3),
    "10+0": (600, 0),
    "15+10": (900, 10),
    "1d": (86400, 0),
    "2d": (2 * 86400, 0),
    "3d": (3 * 86400, 0),
    "7d": (7 * 86400, 0),
}

POSTAL_CONTROLS: frozenset[str] = frozenset({"1d", "2d", "3d", "7d"})

MAX_CHAT_HISTORY = 80
MAX_CHAT_LENGTH = 400
FINISHED_TABLE_TTL_SEC = 1800  # Keep finished tables in memory for 30 min for rematch/review


def _utc_now_iso() -> str:
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _pgn_date() -> str:
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y.%m.%d")


def _parse_user_id(player_key: str | None) -> int | None:
    if not player_key or not isinstance(player_key, str):
        return None
    if not player_key.startswith("user:"):
        return None
    try:
        return int(player_key.split(":", 1)[1])
    except (TypeError, ValueError):
        return None


def _build_pgn(table: "LoungeTable") -> str:
    """Build a clean standard PGN string from server-tracked moves and metadata."""
    white = (table.white["name"] if table.white else "White").replace('"', "'")
    black = (table.black["name"] if table.black else "Black").replace('"', "'")
    result = table.result or "*"
    headers = [
        f'[Event "4Knights Play Lounge"]',
        f'[Site "4Knights Chess Club"]',
        f'[Date "{_pgn_date()}"]',
        f'[Round "-"]',
        f'[White "{white}"]',
        f'[Black "{black}"]',
        f'[Result "{result}"]',
        f'[TimeControl "{table.time_control}"]',
    ]
    w_elo = table.white_elo or (int(table.white.get("elo") or 0) if table.white else 0)
    b_elo = table.black_elo or (int(table.black.get("elo") or 0) if table.black else 0)
    if w_elo > 0:
        headers.append(f'[WhiteElo "{w_elo}"]')
    if b_elo > 0:
        headers.append(f'[BlackElo "{b_elo}"]')
    if table.eco and table.eco != "?":
        headers.append(f'[ECO "{table.eco}"]')
    if table.initial_fen and table.initial_fen != DEFAULT_FEN:
        headers.append('[SetUp "1"]')
        headers.append(f'[FEN "{table.initial_fen}"]')
    if table.reason:
        headers.append(f'[Termination "{table.reason}"]')

    tokens: list[str] = []
    for idx, mv in enumerate(table.moves):
        if idx % 2 == 0:
            tokens.append(f"{idx // 2 + 1}.")
        tokens.append(mv.get("san") or mv.get("uci") or "")
    if result:
        tokens.append(result)
    movetext = " ".join(t for t in tokens if t)
    return "\n".join(headers) + "\n\n" + movetext


def make_saved_game_model(db):
    """Create and bind the SavedGame OxiModel to the app's OxiDB instance."""

    class SavedGame(OxiModel):
        __db__ = db
        __table__ = "lounge_games"

        id: int = Field(primary_key=True, auto_increment=True, label="ID")
        table_id: str = Field(required=True, max_length=32, label="Table ID")
        white_name: str = Field(required=True, max_length=120, label="White")
        white_key: str = Field(default="", max_length=80, label="White Key")
        black_name: str = Field(required=True, max_length=120, label="Black")
        black_key: str = Field(default="", max_length=80, label="Black Key")
        time_control: str = Field(default="5+0", max_length=32, label="Time Control")
        rated: int = Field(default=0, label="Rated")
        white_elo: int = Field(default=0, label="White ELO")
        black_elo: int = Field(default=0, label="Black ELO")
        white_elo_variation: int = Field(default=0, label="White ELO Variation")
        black_elo_variation: int = Field(default=0, label="Black ELO Variation")
        result: str = Field(default="*", max_length=16, label="Result")
        reason: str = Field(default="", max_length=64, label="Reason")
        eco: str = Field(default="", max_length=16, label="ECO")
        moves_json: str = Field(field_type="textarea", default="[]", label="Moves JSON")
        pgn: str = Field(field_type="textarea", default="", label="PGN")
        initial_fen: str = Field(default=DEFAULT_FEN, max_length=160, label="Initial FEN")
        created_at: str = Field(default="", max_length=40, label="Created At")
        finished_at: str = Field(default="", max_length=40, label="Finished At")

    return SavedGame


def make_active_table_model(db):
    """Define the ActiveTable OxiModel bound to the given OxiDB instance."""

    class ActiveTable(OxiModel):
        __db__ = db
        __table__ = "active_tables"

        table_id: str = Field(primary_key=True, max_length=16, label="Table ID")
        status: str = Field(default="playing", max_length=16, label="Status")
        time_control: str = Field(default="5+0", max_length=16, label="Time Control")
        state_json: str = Field(field_type="textarea", default="{}", label="State JSON")
        updated_at: str = Field(default="", max_length=32, label="Updated At")

    return ActiveTable


@dataclass
class ClientConn:
    conn_id: str
    ws: WebSocket
    player_key: str
    name: str
    nickname: str
    is_guest: bool
    avatar_src: str = ""
    country_code: str = ""
    country_name: str = ""
    country_flag_svg: str = ""
    elo: int | None = None
    table_id: str | None = None
    send_lock: asyncio.Lock = field(default_factory=asyncio.Lock)

    def public_info(self) -> dict[str, Any]:
        return {
            "key": self.player_key,
            "name": self.name,
            "nickname": self.nickname,
            "is_guest": self.is_guest,
            "avatar_src": "" if self.is_guest else self.avatar_src,
            "country_code": "" if self.is_guest else self.country_code,
            "country_name": "" if self.is_guest else self.country_name,
            "country_flag_svg": "" if self.is_guest else self.country_flag_svg,
            "elo": None if self.is_guest else self.elo,
        }

    async def send_json_safe(self, payload: dict[str, Any]) -> bool:
        if self.ws.closed:
            return False
        async with self.send_lock:
            if self.ws.closed:
                return False
            try:
                await self.ws.send_json(payload)
                return True
            except (WSDisconnection, BrokenPipeError, ConnectionResetError, OSError, RuntimeError):
                return False


@dataclass
class LoungeTable:
    id: str
    creator_key: str
    creator_name: str
    creator_color_pref: str  # "w", "b", "random"
    time_control: str
    base_ms: int
    inc_ms: int
    creator_info: dict[str, Any] | None = None
    rated: bool = False
    white_elo: int = 0
    black_elo: int = 0
    white_elo_variation: int = 0
    black_elo_variation: int = 0
    status: str = "waiting"  # "waiting" | "playing" | "finished"
    white: dict[str, Any] | None = None
    black: dict[str, Any] | None = None
    white_ms: int = 0
    black_ms: int = 0
    turn: str = "w"
    last_clock_ts: float | None = None
    turn_deadline_utc: float | None = None
    moves: list[dict[str, Any]] = field(default_factory=list)
    initial_fen: str = DEFAULT_FEN
    current_fen: str = DEFAULT_FEN
    eco: str = ""
    pgn: str = ""
    draw_offer: str | None = None
    rematch_offer: str | None = None
    rematch_table_id: str | None = None
    result: str | None = None
    reason: str = ""
    saved_game_id: int | None = None
    chat: deque = field(default_factory=lambda: deque(maxlen=MAX_CHAT_HISTORY))
    created_at: str = field(default_factory=_utc_now_iso)
    finished_at: str | None = None
    finished_mono: float | None = None

    @property
    def is_postal(self) -> bool:
        return self.time_control in POSTAL_CONTROLS

    @property
    def is_timed(self) -> bool:
        return self.base_ms > 0

    @property
    def is_live_timed(self) -> bool:
        return self.is_timed and not self.is_postal

    def player_color(self, player_key: str) -> str | None:
        if self.white and self.white["key"] == player_key:
            return "w"
        if self.black and self.black["key"] == player_key:
            return "b"
        return None

    def current_clocks_ms(self, now_mono: float | None = None) -> tuple[int, int]:
        if self.is_postal:
            if self.status == "playing" and self.turn_deadline_utc is not None:
                rem = max(0, int((self.turn_deadline_utc - time.time()) * 1000))
                if self.turn == "w":
                    return rem, self.base_ms
                return self.base_ms, rem
            return self.white_ms, self.black_ms
        w_ms = self.white_ms
        b_ms = self.black_ms
        if self.status == "playing" and self.is_timed and self.last_clock_ts is not None:
            now = time.monotonic() if now_mono is None else now_mono
            elapsed = max(0, int((now - self.last_clock_ts) * 1000))
            if self.turn == "w":
                w_ms = max(0, w_ms - elapsed)
            else:
                b_ms = max(0, b_ms - elapsed)
        return w_ms, b_ms

    def to_snapshot(self) -> dict[str, Any]:
        w_ms, b_ms = self.current_clocks_ms()
        return {
            "id": self.id,
            "creator_key": self.creator_key,
            "creator_name": self.creator_name,
            "creator_color_pref": self.creator_color_pref,
            "time_control": self.time_control,
            "base_ms": self.base_ms,
            "inc_ms": self.inc_ms,
            "creator_info": self.creator_info,
            "rated": self.rated,
            "white_elo": self.white_elo,
            "black_elo": self.black_elo,
            "status": self.status,
            "white": self.white,
            "black": self.black,
            "white_ms": w_ms,
            "black_ms": b_ms,
            "turn": self.turn,
            "turn_deadline_utc": self.turn_deadline_utc,
            "moves": list(self.moves),
            "initial_fen": self.initial_fen,
            "current_fen": self.current_fen,
            "eco": self.eco,
            "draw_offer": self.draw_offer,
            "created_at": self.created_at,
            "chat": list(self.chat),
        }

    @classmethod
    def from_snapshot(cls, data: dict[str, Any]) -> "LoungeTable":
        tc = str(data.get("time_control") or "5+0")
        base_ms = int(data.get("base_ms") or 0)
        inc_ms = int(data.get("inc_ms") or 0)
        status = str(data.get("status") or "playing")
        is_postal = tc in POSTAL_CONTROLS
        deadline = data.get("turn_deadline_utc")
        deadline_f = float(deadline) if deadline is not None else None
        if status == "playing" and is_postal and deadline_f is None and base_ms > 0:
            deadline_f = time.time() + (base_ms / 1000.0)
        table = cls(
            id=str(data["id"]),
            creator_key=str(data.get("creator_key") or ""),
            creator_name=str(data.get("creator_name") or ""),
            creator_color_pref=str(data.get("creator_color_pref") or "random"),
            time_control=tc,
            base_ms=base_ms,
            inc_ms=inc_ms,
            creator_info=data.get("creator_info"),
            rated=bool(data.get("rated", False)),
            white_elo=int(data.get("white_elo") or 0),
            black_elo=int(data.get("black_elo") or 0),
            status=status,
            white=data.get("white"),
            black=data.get("black"),
            white_ms=int(data.get("white_ms") or base_ms),
            black_ms=int(data.get("black_ms") or base_ms),
            turn=str(data.get("turn") or "w"),
            last_clock_ts=time.monotonic() if (status == "playing" and base_ms > 0 and not is_postal) else None,
            turn_deadline_utc=deadline_f,
            moves=list(data.get("moves") or []),
            initial_fen=str(data.get("initial_fen") or DEFAULT_FEN),
            current_fen=str(data.get("current_fen") or DEFAULT_FEN),
            eco=str(data.get("eco") or ""),
            draw_offer=data.get("draw_offer"),
            created_at=str(data.get("created_at") or _utc_now_iso()),
            chat=deque(list(data.get("chat") or [])[-MAX_CHAT_HISTORY:], maxlen=MAX_CHAT_HISTORY),
        )
        return table

    def lobby_summary(self, spectator_count: int = 0) -> dict[str, Any]:
        w_ms, b_ms = self.current_clocks_ms()
        return {
            "id": self.id,
            "status": self.status,
            "creator_key": self.creator_key,
            "creator_name": self.creator_name,
            "creator_color_pref": self.creator_color_pref,
            "time_control": self.time_control,
            "is_timed": self.is_timed,
            "rated": self.rated,
            "white": self.white,
            "black": self.black,
            "white_ms": w_ms,
            "black_ms": b_ms,
            "moves_count": len(self.moves),
            "spectator_count": spectator_count,
            "result": self.result,
            "reason": self.reason,
            "created_at": self.created_at,
        }

    def full_state(self, spectators: list[dict[str, Any]]) -> dict[str, Any]:
        w_ms, b_ms = self.current_clocks_ms()
        return {
            "id": self.id,
            "status": self.status,
            "creator_key": self.creator_key,
            "creator_name": self.creator_name,
            "creator_color_pref": self.creator_color_pref,
            "time_control": self.time_control,
            "is_timed": self.is_timed,
            "rated": self.rated,
            "white_elo": self.white_elo,
            "black_elo": self.black_elo,
            "white_elo_variation": self.white_elo_variation,
            "black_elo_variation": self.black_elo_variation,
            "base_ms": self.base_ms,
            "inc_ms": self.inc_ms,
            "white": self.white,
            "black": self.black,
            "white_ms": w_ms,
            "black_ms": b_ms,
            "turn": self.turn,
            "clock_running": bool(
                self.status == "playing"
                and self.is_timed
                and (self.turn_deadline_utc is not None if self.is_postal else self.last_clock_ts is not None)
            ),
            "is_postal": self.is_postal,
            "moves": list(self.moves),
            "initial_fen": self.initial_fen,
            "current_fen": self.current_fen,
            "eco": self.eco,
            "pgn": self.pgn or _build_pgn(self),
            "draw_offer": self.draw_offer,
            "rematch_offer": self.rematch_offer,
            "rematch_table_id": self.rematch_table_id,
            "result": self.result,
            "reason": self.reason,
            "saved_game_id": self.saved_game_id,
            "spectators": spectators,
            "spectator_count": len(spectators),
            "chat": list(self.chat),
            "created_at": self.created_at,
            "finished_at": self.finished_at,
        }


class LoungeManager:
    """In-memory Play Lounge coordinator with SQLite persistence for finished games."""

    def __init__(self, saved_game_model, user_model=None, active_table_model=None) -> None:
        self.SavedGame = saved_game_model
        self.User = user_model
        self.ActiveTable = active_table_model
        self.clients: dict[str, ClientConn] = {}
        self.tables: dict[str, LoungeTable] = {}
        self.lobby_chat: deque = deque(maxlen=MAX_CHAT_HISTORY)
        self._lock = asyncio.Lock()
        self._clock_task: asyncio.Task | None = None
        self._chat_seq = 0
        self._on_timed_game_finished = None

    def set_on_timed_game_finished(self, callback) -> None:
        self._on_timed_game_finished = callback

    def start_background_tasks(self) -> None:
        if self._clock_task is None or self._clock_task.done():
            self._clock_task = asyncio.create_task(self._clock_loop())

    async def stop_background_tasks(self) -> None:
        if self._clock_task is not None and not self._clock_task.done():
            self._clock_task.cancel()
            try:
                await self._clock_task
            except asyncio.CancelledError:
                pass
        self._clock_task = None

    def _next_chat_id(self) -> int:
        self._chat_seq += 1
        return self._chat_seq

    def _online_users(self) -> list[dict[str, Any]]:
        seen: dict[str, dict[str, Any]] = {}
        for c in self.clients.values():
            if c.player_key not in seen:
                seen[c.player_key] = c.public_info()
        return sorted(seen.values(), key=lambda u: (u["is_guest"], u["name"].lower()))

    def online_user_ids(self) -> set[int]:
        """Return the set of registered user IDs with an active Lounge WebSocket."""
        ids: set[int] = set()
        for c in self.clients.values():
            if not c.is_guest:
                uid = _parse_user_id(c.player_key)
                if uid is not None:
                    ids.add(uid)
        return ids

    def is_playing_timed(self, user_id: int) -> bool:
        """Return True if the user is currently playing an active live timed game (excludes postal)."""
        key = f"user:{user_id}"
        for table in self.tables.values():
            if table.status == "playing" and table.is_live_timed and table.player_color(key) is not None:
                return True
        return False

    async def _save_active_table(self, table: LoungeTable) -> None:
        if self.ActiveTable is None or table.status not in ("waiting", "playing"):
            return
        try:
            payload = json.dumps(table.to_snapshot(), ensure_ascii=False)
            now = _utc_now_iso()
            existing = await self.ActiveTable.get(table.id)
            if existing is None:
                await self.ActiveTable.create(
                    table_id=table.id,
                    status=table.status,
                    time_control=table.time_control,
                    state_json=payload,
                    updated_at=now,
                )
            else:
                await existing.update(
                    status=table.status,
                    time_control=table.time_control,
                    state_json=payload,
                    updated_at=now,
                )
        except Exception:
            pass

    async def _delete_active_table(self, table_id: str) -> None:
        if self.ActiveTable is None:
            return
        try:
            existing = await self.ActiveTable.get(table_id)
            if existing is not None:
                await existing.delete()
        except Exception:
            pass

    async def persist_all_active_tables(self) -> int:
        """Snapshot every active (waiting/playing) table to SQLite on graceful shutdown."""
        if self.ActiveTable is None:
            return 0
        async with self._lock:
            active = [t for t in self.tables.values() if t.status in ("waiting", "playing")]
        count = 0
        for table in active:
            await self._save_active_table(table)
            count += 1
        return count

    async def restore_active_tables(self) -> int:
        """Reload persisted active tables from SQLite on server startup."""
        if self.ActiveTable is None:
            return 0
        try:
            rows = await self.ActiveTable.all()
        except Exception:
            return 0
        restored = 0
        async with self._lock:
            for row in rows:
                try:
                    snap = json.loads(row.state_json or "{}")
                    if not snap.get("id"):
                        continue
                    table = LoungeTable.from_snapshot(snap)
                    if table.status in ("waiting", "playing") and table.id not in self.tables:
                        self.tables[table.id] = table
                        restored += 1
                except Exception:
                    continue
        return restored

    async def notify_user(self, user_id: int, payload: dict[str, Any]) -> bool:
        """Push a JSON payload to all active Lounge WebSocket connections for a user."""
        key = f"user:{user_id}"
        async with self._lock:
            targets = [c for c in self.clients.values() if c.player_key == key]
        if not targets:
            return False
        await asyncio.gather(*(c.send_json_safe(payload) for c in targets), return_exceptions=True)
        return True

    async def create_challenge_table(
        self,
        challenger_info: dict[str, Any],
        opponent_info: dict[str, Any],
        time_control: str = "1d",
        color_pref: str = "random",
        rated: bool = False,
    ) -> LoungeTable:
        """Create a started LoungeTable from an accepted direct challenge."""
        tc = time_control if time_control in TIME_CONTROLS else "1d"
        cp = color_pref if color_pref in ("w", "b", "random") else "random"
        base_sec, inc_sec = TIME_CONTROLS[tc]
        base_ms = base_sec * 1000
        inc_ms = inc_sec * 1000
        is_rated = bool(rated) and base_ms > 0
        is_postal = tc in POSTAL_CONTROLS

        if cp == "w":
            white_info, black_info = challenger_info, opponent_info
        elif cp == "b":
            white_info, black_info = opponent_info, challenger_info
        else:
            if random.choice([True, False]):
                white_info, black_info = challenger_info, opponent_info
            else:
                white_info, black_info = opponent_info, challenger_info

        async with self._lock:
            table_id = secrets.token_hex(4)
            while table_id in self.tables:
                table_id = secrets.token_hex(4)
            table = LoungeTable(
                id=table_id,
                creator_key=challenger_info["key"],
                creator_name=challenger_info["name"],
                creator_color_pref=cp,
                time_control=tc,
                base_ms=base_ms,
                inc_ms=inc_ms,
                creator_info=challenger_info,
                rated=is_rated,
                status="playing",
                white=white_info,
                black=black_info,
                white_elo=int(white_info.get("elo") or 0),
                black_elo=int(black_info.get("elo") or 0),
                white_ms=base_ms,
                black_ms=base_ms,
                turn="w",
                last_clock_ts=time.monotonic() if (base_ms > 0 and not is_postal) else None,
                turn_deadline_utc=(time.time() + base_sec) if is_postal else None,
            )
            self.tables[table_id] = table

        if table.is_postal:
            await self._save_active_table(table)
        await self._broadcast_lobby_update()
        return table

    def _table_spectators(self, table: LoungeTable) -> list[dict[str, Any]]:
        seen: dict[str, dict[str, Any]] = {}
        for c in self.clients.values():
            if c.table_id == table.id and table.player_color(c.player_key) is None:
                if c.player_key not in seen:
                    seen[c.player_key] = c.public_info()
        return list(seen.values())

    def _table_clients(self, table_id: str) -> list[ClientConn]:
        return [c for c in self.clients.values() if c.table_id == table_id]

    def _lobby_payload(self) -> dict[str, Any]:
        self._prune_old_finished_tables()
        online = self._online_users()
        ordered = sorted(
            (t for t in self.tables.values() if t.status in ("waiting", "playing")),
            key=lambda t: (0 if t.status == "waiting" else 1, t.created_at),
            reverse=False,
        )
        tables_list = [
            t.lobby_summary(spectator_count=len(self._table_spectators(t)))
            for t in ordered
        ]
        return {
            "online_count": len(online),
            "online_users": online,
            "tables": tables_list,
        }

    def _prune_old_finished_tables(self) -> None:
        now = time.monotonic()
        stale_ids = [
            tid
            for tid, t in self.tables.items()
            if t.status == "finished"
            and t.finished_mono is not None
            and (now - t.finished_mono) > FINISHED_TABLE_TTL_SEC
            and not self._table_clients(tid)
        ]
        for tid in stale_ids:
            self.tables.pop(tid, None)

    async def list_recent_games(self, limit: int = 25) -> list[dict[str, Any]]:
        try:
            rows = await self.SavedGame.all(order_by="-id", limit=limit)
        except Exception:
            try:
                rows = list(reversed(await self.SavedGame.all(order_by="id")))[:limit]
            except Exception:
                return []
        result = []
        for g in rows:
            moves_count = 0
            try:
                moves_count = len(json.loads(g.moves_json or "[]"))
            except Exception:
                pass
            result.append({
                "id": g.id,
                "table_id": g.table_id,
                "white": g.white_name,
                "white_key": g.white_key,
                "black": g.black_name,
                "black_key": g.black_key,
                "time_control": g.time_control,
                "rated": bool(getattr(g, "rated", 0)),
                "white_elo": int(getattr(g, "white_elo", 0) or 0),
                "black_elo": int(getattr(g, "black_elo", 0) or 0),
                "white_elo_variation": int(getattr(g, "white_elo_variation", 0) or 0),
                "black_elo_variation": int(getattr(g, "black_elo_variation", 0) or 0),
                "result": g.result,
                "reason": g.reason,
                "eco": g.eco,
                "moves_count": moves_count,
                "created_at": g.created_at,
                "finished_at": g.finished_at,
            })
        return result

    async def get_saved_game(self, game_id: int) -> dict[str, Any] | None:
        g = await self.SavedGame.get(game_id)
        if g is None:
            return None
        try:
            moves = json.loads(g.moves_json or "[]")
        except Exception:
            moves = []
        return {
            "id": g.id,
            "table_id": g.table_id,
            "white": g.white_name,
            "black": g.black_name,
            "time_control": g.time_control,
            "rated": bool(getattr(g, "rated", 0)),
            "white_elo": int(getattr(g, "white_elo", 0) or 0),
            "black_elo": int(getattr(g, "black_elo", 0) or 0),
            "white_elo_variation": int(getattr(g, "white_elo_variation", 0) or 0),
            "black_elo_variation": int(getattr(g, "black_elo_variation", 0) or 0),
            "result": g.result,
            "reason": g.reason,
            "eco": g.eco,
            "moves": moves,
            "pgn": g.pgn,
            "initial_fen": g.initial_fen or DEFAULT_FEN,
            "created_at": g.created_at,
            "finished_at": g.finished_at,
        }

    async def _persist_finished_game(self, table: LoungeTable) -> int | None:
        if table.saved_game_id is not None:
            return table.saved_game_id
        if not table.white or not table.black:
            return None
        pgn_text = _build_pgn(table)
        table.pgn = pgn_text
        san_moves = [m.get("san") or m.get("uci") or "" for m in table.moves]
        try:
            rec = await self.SavedGame.create(
                table_id=table.id,
                white_name=table.white["name"],
                white_key=table.white["key"],
                black_name=table.black["name"],
                black_key=table.black["key"],
                time_control=table.time_control,
                rated=1 if table.rated else 0,
                white_elo=table.white_elo,
                black_elo=table.black_elo,
                white_elo_variation=table.white_elo_variation if table.rated else 0,
                black_elo_variation=table.black_elo_variation if table.rated else 0,
                result=table.result or "*",
                reason=table.reason or "",
                eco=table.eco or "",
                moves_json=json.dumps(san_moves, ensure_ascii=False),
                pgn=pgn_text,
                initial_fen=table.initial_fen or DEFAULT_FEN,
                created_at=table.created_at,
                finished_at=table.finished_at or _utc_now_iso(),
            )
            table.saved_game_id = rec.id
            return rec.id
        except Exception:
            return None

    async def _broadcast_all(self, payload: dict[str, Any]) -> None:
        conns = list(self.clients.values())
        if not conns:
            return
        await asyncio.gather(*(c.send_json_safe(payload) for c in conns), return_exceptions=True)

    async def _broadcast_table(self, table_id: str, payload: dict[str, Any]) -> None:
        conns = self._table_clients(table_id)
        if not conns:
            return
        await asyncio.gather(*(c.send_json_safe(payload) for c in conns), return_exceptions=True)

    async def _broadcast_lobby_update(self) -> None:
        await self._broadcast_all({"type": "lobby_update", **self._lobby_payload()})

    async def _send_table_state(self, conn: ClientConn, table: LoungeTable) -> None:
        role = table.player_color(conn.player_key) or "spectator"
        spectators = self._table_spectators(table)
        await conn.send_json_safe({
            "type": "table_state",
            "table": table.full_state(spectators),
            "my_role": role,
        })

    async def _broadcast_table_state(self, table: LoungeTable) -> None:
        conns = self._table_clients(table.id)
        if not conns:
            return
        spectators = self._table_spectators(table)
        state = table.full_state(spectators)
        await asyncio.gather(
            *(
                c.send_json_safe({
                    "type": "table_state",
                    "table": state,
                    "my_role": table.player_color(c.player_key) or "spectator",
                })
                for c in conns
            ),
            return_exceptions=True,
        )

    async def _broadcast_spectators(self, table: LoungeTable) -> None:
        spectators = self._table_spectators(table)
        await self._broadcast_table(
            table.id,
            {
                "type": "spectators_update",
                "table_id": table.id,
                "count": len(spectators),
                "spectators": spectators,
            },
        )

    async def _settle_rated_elo(self, table: LoungeTable) -> None:
        """Apply FIDE standard ELO updates for eligible rated games.

        Rules enforced:
        - Only rated, timed games between two distinct registered users.
        - Games with fewer than MIN_RATED_PLIES (< 2 plies) are aborted / unrated.
        - Updates both users in SQLite and syncs live ClientConn ELOs.
        """
        table.white_elo_variation = 0
        table.black_elo_variation = 0
        if table.white and not table.white.get("is_guest") and table.white.get("elo"):
            table.white_elo = int(table.white["elo"])
        if table.black and not table.black.get("is_guest") and table.black.get("elo"):
            table.black_elo = int(table.black["elo"])

        if not table.rated:
            return

        w_uid = _parse_user_id(table.white["key"]) if table.white else None
        b_uid = _parse_user_id(table.black["key"]) if table.black else None
        if (
            not table.is_timed
            or len(table.moves) < MIN_RATED_PLIES
            or table.result not in ("1-0", "0-1", "1/2-1/2")
            or w_uid is None
            or b_uid is None
            or w_uid == b_uid
            or self.User is None
        ):
            table.rated = False
            return

        w_user = await self.User.get(w_uid)
        b_user = await self.User.get(b_uid)
        if w_user is None or b_user is None:
            table.rated = False
            return

        w_elo = int(w_user.elo) if w_user.elo is not None else 1600
        b_elo = int(b_user.elo) if b_user.elo is not None else 1600
        w_games = int(getattr(w_user, "rated_games", 0) or 0)
        b_games = int(getattr(b_user, "rated_games", 0) or 0)
        w_peak = int(getattr(w_user, "peak_elo", None) or w_elo)
        b_peak = int(getattr(b_user, "peak_elo", None) or b_elo)

        upd = calculate_fide_game_elo(
            w_elo,
            b_elo,
            table.result,
            white_rated_games=w_games,
            black_rated_games=b_games,
            white_peak_elo=w_peak,
            black_peak_elo=b_peak,
        )

        await w_user.update(
            elo=upd.white_after,
            rated_games=w_games + 1,
            peak_elo=max(w_peak, upd.white_after),
        )
        await b_user.update(
            elo=upd.black_after,
            rated_games=b_games + 1,
            peak_elo=max(b_peak, upd.black_after),
        )

        table.white_elo = upd.white_before
        table.black_elo = upd.black_before
        table.white_elo_variation = upd.white_delta
        table.black_elo_variation = upd.black_delta
        if table.white is not None:
            table.white["elo"] = upd.white_after
        if table.black is not None:
            table.black["elo"] = upd.black_after

        # Sync live ELO on all active WebSocket connections for both players
        w_key = table.white["key"] if table.white else ""
        b_key = table.black["key"] if table.black else ""
        async with self._lock:
            for c in self.clients.values():
                if c.player_key == w_key:
                    c.elo = upd.white_after
                elif c.player_key == b_key:
                    c.elo = upd.black_after

    async def _finish_table(self, table: LoungeTable, result: str, reason: str) -> None:
        if table.status == "finished":
            return
        w_ms, b_ms = table.current_clocks_ms()
        table.white_ms = w_ms
        table.black_ms = b_ms
        table.last_clock_ts = None
        table.turn_deadline_utc = None
        table.status = "finished"
        table.result = result
        table.reason = reason
        table.draw_offer = None
        table.finished_at = _utc_now_iso()
        table.finished_mono = time.monotonic()

        await self._delete_active_table(table.id)
        await self._settle_rated_elo(table)
        saved_id = await self._persist_finished_game(table)
        await self._broadcast_table(
            table.id,
            {
                "type": "game_over",
                "table_id": table.id,
                "result": result,
                "reason": reason,
                "white_ms": table.white_ms,
                "black_ms": table.black_ms,
                "pgn": table.pgn,
                "saved_game_id": saved_id,
                "rated": table.rated,
                "white_elo": table.white_elo,
                "black_elo": table.black_elo,
                "white_elo_variation": table.white_elo_variation,
                "black_elo_variation": table.black_elo_variation,
                "white_elo_after": table.white.get("elo") if table.white else None,
                "black_elo_after": table.black.get("elo") if table.black else None,
            },
        )
        await self._broadcast_lobby_update()
        recent = await self.list_recent_games()
        await self._broadcast_all({"type": "recent_games_update", "recent_games": recent})

        # Flush any deferred notifications for players who just finished a live timed game
        if table.is_live_timed and self._on_timed_game_finished is not None:
            finished_uids: list[int] = []
            for seat in (table.white, table.black):
                uid = _parse_user_id(seat["key"] if seat else None)
                if uid is not None and not self.is_playing_timed(uid):
                    finished_uids.append(uid)
            if finished_uids:
                try:
                    await self._on_timed_game_finished(finished_uids)
                except Exception:
                    pass

    async def _clock_loop(self) -> None:
        while True:
            try:
                await asyncio.sleep(0.5)
                timed_out: list[tuple[LoungeTable, str]] = []
                now = time.monotonic()
                async with self._lock:
                    for table in list(self.tables.values()):
                        if table.status != "playing" or not table.is_timed:
                            continue
                        if table.is_postal:
                            if table.turn_deadline_utc is None:
                                continue
                        elif table.last_clock_ts is None:
                            continue
                        w_ms, b_ms = table.current_clocks_ms(now)
                        if table.turn == "w" and w_ms <= 0:
                            table.white_ms = 0
                            timed_out.append((table, "w"))
                        elif table.turn == "b" and b_ms <= 0:
                            table.black_ms = 0
                            timed_out.append((table, "b"))
                for table, loser in timed_out:
                    result = "0-1" if loser == "w" else "1-0"
                    await self._finish_table(table, result, "timeout")
            except asyncio.CancelledError:
                raise
            except Exception:
                pass

    # ------------------------------------------------------------------
    # Connection Lifecycle & Message Dispatch
    # ------------------------------------------------------------------

    async def connect(
        self,
        ws: WebSocket,
        player_key: str,
        name: str,
        nickname: str,
        is_guest: bool,
        avatar_src: str = "",
        country_code: str = "",
        country_name: str = "",
        country_flag_svg: str = "",
        elo: int | None = None,
    ) -> ClientConn:
        self.start_background_tasks()
        conn = ClientConn(
            conn_id=secrets.token_hex(8),
            ws=ws,
            player_key=player_key,
            name=name,
            nickname=nickname,
            is_guest=is_guest,
            avatar_src=avatar_src,
            country_code=country_code,
            country_name=country_name,
            country_flag_svg=country_flag_svg,
            elo=elo,
        )
        async with self._lock:
            self.clients[conn.conn_id] = conn
            active_table = self._find_active_table_for_player(player_key)

        recent = await self.list_recent_games()
        await conn.send_json_safe({
            "type": "welcome",
            "me": conn.public_info(),
            "lobby": {
                **self._lobby_payload(),
                "chat": list(self.lobby_chat),
                "recent_games": recent,
            },
            "active_table_id": active_table.id if active_table else None,
        })
        await self._broadcast_lobby_update()
        return conn

    def _find_active_table_for_player(self, player_key: str) -> LoungeTable | None:
        for t in self.tables.values():
            if t.status == "playing" and t.player_color(player_key) is not None:
                return t
        for t in self.tables.values():
            if t.status == "waiting" and t.creator_key == player_key:
                return t
        return None

    async def disconnect(self, conn: ClientConn) -> None:
        left_table: LoungeTable | None = None
        async with self._lock:
            self.clients.pop(conn.conn_id, None)
            if conn.table_id and conn.table_id in self.tables:
                left_table = self.tables[conn.table_id]
        if left_table is not None:
            await self._broadcast_spectators(left_table)
        await self._broadcast_lobby_update()

    async def handle_message(self, conn: ClientConn, data: Any) -> None:
        if not isinstance(data, dict):
            return
        msg_type = str(data.get("type") or "").strip()
        if not msg_type:
            return

        if msg_type == "create_table":
            await self._on_create_table(conn, data)
        elif msg_type == "cancel_table":
            await self._on_cancel_table(conn, data)
        elif msg_type == "join_table":
            await self._on_join_table(conn, data)
        elif msg_type == "spectate_table":
            await self._on_spectate_table(conn, data)
        elif msg_type == "leave_table":
            await self._on_leave_table(conn, data)
        elif msg_type == "make_move":
            await self._on_make_move(conn, data)
        elif msg_type == "resign":
            await self._on_resign(conn, data)
        elif msg_type == "offer_draw":
            await self._on_offer_draw(conn, data)
        elif msg_type == "respond_draw":
            await self._on_respond_draw(conn, data)
        elif msg_type == "offer_rematch":
            await self._on_offer_rematch(conn, data)
        elif msg_type == "accept_rematch":
            await self._on_accept_rematch(conn, data)
        elif msg_type == "send_lobby_chat":
            await self._on_lobby_chat(conn, data)
        elif msg_type == "send_table_chat":
            await self._on_table_chat(conn, data)
        elif msg_type == "sync_table":
            await self._on_sync_table(conn, data)

    async def _on_create_table(self, conn: ClientConn, data: dict[str, Any]) -> None:
        tc = str(data.get("time_control") or "5+0").strip()
        if tc not in TIME_CONTROLS:
            tc = "5+0"
        color_pref = str(data.get("color") or "random").strip().lower()
        if color_pref not in ("w", "b", "random"):
            color_pref = "random"
        base_sec, inc_sec = TIME_CONTROLS[tc]
        base_ms = base_sec * 1000
        inc_ms = inc_sec * 1000
        wants_rated = bool(data.get("rated", False))
        # Only signed-in users on timed controls can create rated games
        is_rated = wants_rated and (not conn.is_guest) and (base_ms > 0)

        async with self._lock:
            # Remove any existing waiting table by this player to avoid clutter
            old_waiting = [
                tid
                for tid, t in self.tables.items()
                if t.status == "waiting" and t.creator_key == conn.player_key
            ]
            for tid in old_waiting:
                self.tables.pop(tid, None)

            table_id = secrets.token_hex(4)
            while table_id in self.tables:
                table_id = secrets.token_hex(4)

            creator_info = conn.public_info()
            table = LoungeTable(
                id=table_id,
                creator_key=conn.player_key,
                creator_name=conn.name,
                creator_color_pref=color_pref,
                time_control=tc,
                base_ms=base_ms,
                inc_ms=inc_ms,
                creator_info=creator_info,
                rated=is_rated,
                white=creator_info if color_pref == "w" else None,
                black=creator_info if color_pref == "b" else None,
                white_ms=base_ms,
                black_ms=base_ms,
            )
            self.tables[table_id] = table
            conn.table_id = table_id

        await self._send_table_state(conn, table)
        await self._broadcast_lobby_update()

    async def _on_cancel_table(self, conn: ClientConn, data: dict[str, Any]) -> None:
        table_id = str(data.get("table_id") or conn.table_id or "").strip()
        cancelled = False
        affected_conns: list[ClientConn] = []
        async with self._lock:
            table = self.tables.get(table_id)
            if table and table.status == "waiting" and table.creator_key == conn.player_key:
                self.tables.pop(table_id, None)
                cancelled = True
                for c in self.clients.values():
                    if c.table_id == table_id:
                        c.table_id = None
                        affected_conns.append(c)
        if cancelled:
            await self._delete_active_table(table_id)
            await asyncio.gather(
                *(c.send_json_safe({"type": "table_cancelled", "table_id": table_id}) for c in affected_conns),
                return_exceptions=True,
            )
            await self._broadcast_lobby_update()

    async def _on_join_table(self, conn: ClientConn, data: dict[str, Any]) -> None:
        table_id = str(data.get("table_id") or "").strip()
        started = False
        err_msg: str | None = None
        table: LoungeTable | None = None

        async with self._lock:
            table = self.tables.get(table_id)
            if table is None:
                err_msg = "table_not_found"
            elif table.status == "waiting":
                if table.creator_key == conn.player_key:
                    # Creator re-entering their own waiting room
                    conn.table_id = table.id
                elif table.rated and conn.is_guest:
                    err_msg = "rated_requires_account"
                else:
                    # Seat opponent & start the game!
                    joiner_info = conn.public_info()
                    creator_info = table.white or table.black or table.creator_info or {
                        "key": table.creator_key,
                        "name": table.creator_name,
                        "nickname": table.creator_name,
                        "is_guest": table.creator_key.startswith("guest:"),
                    }
                    if table.creator_color_pref == "w":
                        table.white = creator_info
                        table.black = joiner_info
                    elif table.creator_color_pref == "b":
                        table.black = creator_info
                        table.white = joiner_info
                    else:
                        if random.choice([True, False]):
                            table.white = creator_info
                            table.black = joiner_info
                        else:
                            table.white = joiner_info
                            table.black = creator_info
                    table.white_elo = int(table.white.get("elo") or 0) if table.white else 0
                    table.black_elo = int(table.black.get("elo") or 0) if table.black else 0
                    table.status = "playing"
                    table.turn = "w"
                    table.white_ms = table.base_ms
                    table.black_ms = table.base_ms
                    table.last_clock_ts = time.monotonic() if table.is_live_timed else None
                    table.turn_deadline_utc = (time.time() + (table.base_ms / 1000.0)) if table.is_postal else None
                    conn.table_id = table.id
                    # Also pull the creator's open lounge tabs into the started game
                    for c in self.clients.values():
                        if c.player_key == table.creator_key and c.table_id is None:
                            c.table_id = table.id
                    started = True
            else:
                # Ongoing or finished: reconnect player or attach as spectator
                conn.table_id = table.id

        if err_msg:
            await conn.send_json_safe({"type": "error", "code": err_msg})
            return

        assert table is not None
        if started:
            if table.is_postal:
                await self._save_active_table(table)
            await self._broadcast_table_state(table)
            await self._broadcast_lobby_update()
        else:
            await self._send_table_state(conn, table)
            await self._broadcast_spectators(table)
            await self._broadcast_lobby_update()

    async def _on_spectate_table(self, conn: ClientConn, data: dict[str, Any]) -> None:
        table_id = str(data.get("table_id") or "").strip()
        async with self._lock:
            table = self.tables.get(table_id)
            if table is None:
                await conn.send_json_safe({"type": "error", "code": "table_not_found"})
                return
            conn.table_id = table.id
        await self._send_table_state(conn, table)
        await self._broadcast_spectators(table)
        await self._broadcast_lobby_update()

    async def _on_leave_table(self, conn: ClientConn, data: dict[str, Any]) -> None:
        prev_id = conn.table_id
        table: LoungeTable | None = None
        cancelled = False
        async with self._lock:
            conn.table_id = None
            if prev_id and prev_id in self.tables:
                table = self.tables[prev_id]
                # If creator leaves their own waiting table and has no other socket on it, keep it waiting unless explicitly cancelled
                if table.status == "waiting" and table.creator_key == conn.player_key and data.get("cancel"):
                    self.tables.pop(prev_id, None)
                    cancelled = True
        if table and not cancelled:
            await self._broadcast_spectators(table)
        await self._broadcast_lobby_update()

    async def _on_sync_table(self, conn: ClientConn, data: dict[str, Any]) -> None:
        table_id = str(data.get("table_id") or conn.table_id or "").strip()
        table = self.tables.get(table_id)
        if table:
            conn.table_id = table.id
            await self._send_table_state(conn, table)

    async def _on_make_move(self, conn: ClientConn, data: dict[str, Any]) -> None:
        table_id = str(data.get("table_id") or conn.table_id or "").strip()
        uci = str(data.get("uci") or "").strip()
        san = str(data.get("san") or uci).strip()
        fen = str(data.get("fen") or "").strip()
        eco = str(data.get("eco") or "").strip()
        defined = bool(data.get("defined", False))
        client_result = str(data.get("result") or "").strip()
        client_reason = str(data.get("reason") or "").strip()

        if not uci:
            return

        finished_info: tuple[str, str] | None = None
        move_entry: dict[str, Any] | None = None

        async with self._lock:
            table = self.tables.get(table_id)
            if table is None or table.status != "playing":
                return
            my_color = table.player_color(conn.player_key)
            if my_color != table.turn:
                # Out-of-turn move: resync client
                await self._send_table_state(conn, table)
                return

            now = time.monotonic()
            if table.is_postal:
                if table.turn_deadline_utc is not None and time.time() >= table.turn_deadline_utc:
                    if my_color == "w":
                        table.white_ms = 0
                        finished_info = ("0-1", "timeout")
                    else:
                        table.black_ms = 0
                        finished_info = ("1-0", "timeout")
                else:
                    # Postal mode: each move resets the per-move clock
                    table.white_ms = table.base_ms
                    table.black_ms = table.base_ms
            elif table.is_timed and table.last_clock_ts is not None:
                elapsed = max(0, int((now - table.last_clock_ts) * 1000))
                if my_color == "w":
                    table.white_ms = max(0, table.white_ms - elapsed)
                    if table.white_ms <= 0:
                        finished_info = ("0-1", "timeout")
                    else:
                        table.white_ms += table.inc_ms
                else:
                    table.black_ms = max(0, table.black_ms - elapsed)
                    if table.black_ms <= 0:
                        finished_info = ("1-0", "timeout")
                    else:
                        table.black_ms += table.inc_ms

            if finished_info is None:
                move_entry = {
                    "uci": uci,
                    "san": san,
                    "fen": fen,
                    "by": my_color,
                    "white_ms": table.white_ms,
                    "black_ms": table.black_ms,
                }
                table.moves.append(move_entry)
                if fen:
                    table.current_fen = fen
                if eco and eco != "?":
                    table.eco = eco
                table.turn = "b" if my_color == "w" else "w"
                if table.is_postal:
                    table.turn_deadline_utc = time.time() + (table.base_ms / 1000.0)
                    table.last_clock_ts = None
                else:
                    table.last_clock_ts = now if table.is_timed else None
                # Making a move declines any pending opponent draw offer
                if table.draw_offer and table.draw_offer != my_color:
                    table.draw_offer = None

                if defined:
                    res = client_result if client_result in ("1-0", "0-1", "1/2-1/2") else "1/2-1/2"
                    rsn = client_reason or "checkmate"
                    finished_info = (res, rsn)

        if move_entry is not None:
            await self._broadcast_table(
                table.id,
                {
                    "type": "move_made",
                    "table_id": table.id,
                    "move": move_entry,
                    "moves_count": len(table.moves),
                    "turn": table.turn,
                    "white_ms": table.white_ms,
                    "black_ms": table.black_ms,
                    "eco": table.eco,
                    "draw_offer": table.draw_offer,
                },
            )
            if finished_info is None:
                if table.is_postal:
                    await self._save_active_table(table)
                await self._broadcast_lobby_update()

        if finished_info is not None:
            await self._finish_table(table, finished_info[0], finished_info[1])

    async def _on_resign(self, conn: ClientConn, data: dict[str, Any]) -> None:
        table_id = str(data.get("table_id") or conn.table_id or "").strip()
        async with self._lock:
            table = self.tables.get(table_id)
            if table is None or table.status != "playing":
                return
            my_color = table.player_color(conn.player_key)
            if my_color is None:
                return
        result = "0-1" if my_color == "w" else "1-0"
        reason = "white_resigned" if my_color == "w" else "black_resigned"
        await self._finish_table(table, result, reason)

    async def _on_offer_draw(self, conn: ClientConn, data: dict[str, Any]) -> None:
        table_id = str(data.get("table_id") or conn.table_id or "").strip()
        async with self._lock:
            table = self.tables.get(table_id)
            if table is None or table.status != "playing":
                return
            my_color = table.player_color(conn.player_key)
            if my_color is None:
                return
            if table.draw_offer == my_color:
                return
            if table.draw_offer and table.draw_offer != my_color:
                # Mutual draw offer -> accept immediately
                accept = True
            else:
                table.draw_offer = my_color
                accept = False

        if accept:
            await self._finish_table(table, "1/2-1/2", "draw_agreement")
        else:
            await self._broadcast_table(
                table.id,
                {"type": "draw_offered", "table_id": table.id, "by": my_color},
            )

    async def _on_respond_draw(self, conn: ClientConn, data: dict[str, Any]) -> None:
        table_id = str(data.get("table_id") or conn.table_id or "").strip()
        accept = bool(data.get("accept", False))
        async with self._lock:
            table = self.tables.get(table_id)
            if table is None or table.status != "playing":
                return
            my_color = table.player_color(conn.player_key)
            if my_color is None or not table.draw_offer or table.draw_offer == my_color:
                return
            if not accept:
                table.draw_offer = None

        if accept:
            await self._finish_table(table, "1/2-1/2", "draw_agreement")
        else:
            await self._broadcast_table(
                table.id,
                {"type": "draw_declined", "table_id": table.id, "by": my_color},
            )

    async def _on_offer_rematch(self, conn: ClientConn, data: dict[str, Any]) -> None:
        table_id = str(data.get("table_id") or conn.table_id or "").strip()
        should_create = False
        async with self._lock:
            table = self.tables.get(table_id)
            if table is None or table.status != "finished" or not table.white or not table.black:
                return
            my_color = table.player_color(conn.player_key)
            if my_color is None:
                return
            if table.rematch_table_id and table.rematch_table_id in self.tables:
                return
            if table.rematch_offer and table.rematch_offer != my_color:
                should_create = True
            else:
                table.rematch_offer = my_color

        if should_create:
            await self._spawn_rematch(table)
        else:
            await self._broadcast_table(
                table.id,
                {"type": "rematch_offered", "table_id": table.id, "by": my_color},
            )

    async def _on_accept_rematch(self, conn: ClientConn, data: dict[str, Any]) -> None:
        table_id = str(data.get("table_id") or conn.table_id or "").strip()
        async with self._lock:
            table = self.tables.get(table_id)
            if table is None or table.status != "finished" or not table.white or not table.black:
                return
            my_color = table.player_color(conn.player_key)
            if my_color is None or not table.rematch_offer or table.rematch_offer == my_color:
                return
            if table.rematch_table_id and table.rematch_table_id in self.tables:
                return
        await self._spawn_rematch(table)

    async def _spawn_rematch(self, old_table: LoungeTable) -> None:
        async with self._lock:
            if old_table.rematch_table_id and old_table.rematch_table_id in self.tables:
                return
            new_id = secrets.token_hex(4)
            while new_id in self.tables:
                new_id = secrets.token_hex(4)
            # Swap colors for fairness and carry forward updated ratings & rated flag
            new_white = dict(old_table.black)  # type: ignore[arg-type]
            new_black = dict(old_table.white)  # type: ignore[arg-type]
            rematch_rated = bool(
                old_table.rated
                and old_table.is_timed
                and not new_white.get("is_guest")
                and not new_black.get("is_guest")
            )
            new_table = LoungeTable(
                id=new_id,
                creator_key=new_white["key"],
                creator_name=new_white["name"],
                creator_color_pref="w",
                time_control=old_table.time_control,
                base_ms=old_table.base_ms,
                inc_ms=old_table.inc_ms,
                rated=rematch_rated,
                white_elo=int(new_white.get("elo") or 0),
                black_elo=int(new_black.get("elo") or 0),
                status="playing",
                white=new_white,
                black=new_black,
                white_ms=old_table.base_ms,
                black_ms=old_table.base_ms,
                turn="w",
                last_clock_ts=time.monotonic() if old_table.is_live_timed else None,
                turn_deadline_utc=(time.time() + (old_table.base_ms / 1000.0)) if old_table.is_postal else None,
            )
            self.tables[new_id] = new_table
            old_table.rematch_table_id = new_id
            old_table.rematch_offer = None

            # Move all sockets currently viewing old_table to the rematch table
            for c in self.clients.values():
                if c.table_id == old_table.id:
                    c.table_id = new_id

        if new_table.is_postal:
            await self._save_active_table(new_table)
        await self._broadcast_table(
            new_table.id,
            {"type": "rematch_started", "old_table_id": old_table.id, "new_table_id": new_table.id},
        )
        await self._broadcast_table_state(new_table)
        await self._broadcast_lobby_update()

    async def _on_lobby_chat(self, conn: ClientConn, data: dict[str, Any]) -> None:
        text = str(data.get("text") or "").strip()
        if not text:
            return
        text = text[:MAX_CHAT_LENGTH]
        msg = {
            "id": self._next_chat_id(),
            "author": conn.name,
            "is_guest": conn.is_guest,
            "text": text,
            "ts": datetime.datetime.now().strftime("%H:%M"),
        }
        async with self._lock:
            self.lobby_chat.append(msg)
        await self._broadcast_all({"type": "lobby_chat", "msg": msg})

    async def _on_table_chat(self, conn: ClientConn, data: dict[str, Any]) -> None:
        table_id = str(data.get("table_id") or conn.table_id or "").strip()
        text = str(data.get("text") or "").strip()
        if not text or not table_id:
            return
        text = text[:MAX_CHAT_LENGTH]
        async with self._lock:
            table = self.tables.get(table_id)
            if table is None:
                return
            role = table.player_color(conn.player_key) or "spectator"
            msg = {
                "id": self._next_chat_id(),
                "author": conn.name,
                "is_guest": conn.is_guest,
                "role": role,
                "text": text,
                "ts": datetime.datetime.now().strftime("%H:%M"),
            }
            table.chat.append(msg)
        await self._broadcast_table(table_id, {"type": "table_chat", "table_id": table_id, "msg": msg})
