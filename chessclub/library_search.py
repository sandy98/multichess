# -*- coding: utf-8 -*-
"""Fast incremental SQLite header index and search engine for games/Library PGNs."""

from __future__ import annotations

import asyncio
import re
import sqlite3
from pathlib import Path
from typing import Any

_TAG_RE = re.compile(rb'^\[([A-Za-z0-9_]+)\s+"(.*)"\]\s*$')
_YEAR_RE = re.compile(r'(\d{4})')
_SKIP_ROOT_DIRS = {"puzzles", "data"}
_HEADER_LINE_RE = re.compile(r'^\[[^\]]*\]\s*$', re.MULTILINE)
_COMMENT_RE = re.compile(r'\{[^}]*\}')
_NAG_RE = re.compile(r'\$\d+')
_MOVENUM_RE = re.compile(r'\b\d+\.+')
_RESULT_TOK_RE = re.compile(r'\b(1-0|0-1|1/2-1/2|\*)\b')


def pgn_dedup_key(pgn_text: str) -> str:
    """Return a canonical move-sequence key to deduplicate identical games across collections."""
    body = _HEADER_LINE_RE.sub("", pgn_text)
    body = _COMMENT_RE.sub(" ", body)
    body = _NAG_RE.sub(" ", body)
    body = _MOVENUM_RE.sub(" ", body)
    body = _RESULT_TOK_RE.sub(" ", body)
    moves = " ".join(body.split())
    if moves:
        return f"m:{moves}"
    return f"raw:{' '.join(pgn_text.split())}"

_index_lock = asyncio.Lock()


def _init_index_db(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;
        CREATE TABLE IF NOT EXISTS indexed_files (
            rel_path TEXT PRIMARY KEY,
            mtime REAL NOT NULL,
            size INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS games (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            rel_path TEXT NOT NULL,
            byte_offset INTEGER NOT NULL,
            byte_length INTEGER NOT NULL,
            white TEXT NOT NULL DEFAULT '',
            black TEXT NOT NULL DEFAULT '',
            white_l TEXT NOT NULL DEFAULT '',
            black_l TEXT NOT NULL DEFAULT '',
            result TEXT NOT NULL DEFAULT '',
            eco TEXT NOT NULL DEFAULT '',
            year INTEGER DEFAULT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_games_path ON games(rel_path);
        CREATE INDEX IF NOT EXISTS idx_games_eco ON games(eco);
        CREATE INDEX IF NOT EXISTS idx_games_year ON games(year);
        CREATE INDEX IF NOT EXISTS idx_games_result ON games(result);
        """
    )


def _decode_tag_val(raw: bytes) -> str:
    try:
        return raw.decode("utf-8").strip()
    except UnicodeDecodeError:
        return raw.decode("latin-1", errors="replace").strip()


def _extract_year(date_val: str) -> int | None:
    m = _YEAR_RE.search(date_val or "")
    if not m:
        return None
    try:
        return int(m.group(1))
    except ValueError:
        return None


def _parse_pgn_file_headers(path: Path) -> list[tuple[int, int, str, str, str, str, str, str, int | None]]:
    """Scan a PGN file in binary mode and return (offset, length, white, black, white_l, black_l, result, eco, year)."""
    results: list[tuple[int, int, str, str, str, str, str, str, int | None]] = []
    try:
        data = path.read_bytes()
    except OSError:
        return results

    if not data:
        return results

    # Split into lines keeping exact byte offsets
    games_raw: list[tuple[int, int, dict[str, str]]] = []
    pos = 0
    total = len(data)
    cur_start: int | None = None
    cur_end: int = 0
    cur_headers: dict[str, str] = {}
    in_moves = False

    while pos < total:
        nl = data.find(b"\n", pos)
        if nl == -1:
            line = data[pos:total]
            next_pos = total
        else:
            line = data[pos : nl + 1]
            next_pos = nl + 1

        stripped = line.strip()
        if not stripped:
            if cur_start is not None and cur_headers and not in_moves:
                in_moves = True
        elif stripped.startswith(b"["):
            m = _TAG_RE.match(stripped)
            if m:
                if cur_start is not None and in_moves:
                    games_raw.append((cur_start, cur_end, cur_headers))
                    cur_start = pos
                    cur_end = next_pos
                    cur_headers = {}
                    in_moves = False
                elif cur_start is None:
                    cur_start = pos
                tag = m.group(1).decode("ascii", errors="ignore")
                if tag in ("White", "Black", "Result", "ECO", "Date"):
                    cur_headers[tag] = _decode_tag_val(m.group(2))
                cur_end = next_pos
            else:
                if cur_start is not None:
                    in_moves = True
                    cur_end = next_pos
        else:
            if cur_start is not None:
                in_moves = True
                cur_end = next_pos

        pos = next_pos

    if cur_start is not None and cur_headers:
        games_raw.append((cur_start, cur_end, cur_headers))

    for start, end, hdrs in games_raw:
        white = hdrs.get("White", "")
        black = hdrs.get("Black", "")
        result = hdrs.get("Result", "")
        eco = hdrs.get("ECO", "").upper()
        year = _extract_year(hdrs.get("Date", ""))
        results.append(
            (
                start,
                max(0, end - start),
                white,
                black,
                white.lower(),
                black.lower(),
                result,
                eco,
                year,
            )
        )
    return results


def _iter_library_pgns(root: Path) -> list[tuple[str, Path, float, int]]:
    items: list[tuple[str, Path, float, int]] = []
    if not root.is_dir():
        return items
    for p in root.rglob("*.pgn"):
        if not p.is_file():
            continue
        try:
            rel_parts = p.relative_to(root).parts
        except ValueError:
            continue
        if not rel_parts:
            continue
        if any(part.startswith(".") for part in rel_parts):
            continue
        if len(rel_parts) > 1 and rel_parts[0].lower() in _SKIP_ROOT_DIRS:
            continue
        try:
            st = p.stat()
        except OSError:
            continue
        items.append((p.relative_to(root).as_posix(), p, st.st_mtime, st.st_size))
    return items


def _sync_index_sync(index_db_path: Path, library_root: Path) -> None:
    index_db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(index_db_path))
    try:
        _init_index_db(conn)
        cur = conn.cursor()
        existing = {
            row[0]: (float(row[1]), int(row[2]))
            for row in cur.execute("SELECT rel_path, mtime, size FROM indexed_files")
        }
        disk_files = _iter_library_pgns(library_root)
        disk_map = {rel: (p, mtime, size) for rel, p, mtime, size in disk_files}

        removed = [rel for rel in existing if rel not in disk_map]
        to_index = [
            (rel, p, mtime, size)
            for rel, (p, mtime, size) in disk_map.items()
            if rel not in existing
            or abs(existing[rel][0] - mtime) > 1e-3
            or existing[rel][1] != size
        ]

        if not removed and not to_index:
            return

        with conn:
            for rel in removed:
                cur.execute("DELETE FROM games WHERE rel_path = ?", (rel,))
                cur.execute("DELETE FROM indexed_files WHERE rel_path = ?", (rel,))

            for rel, p, mtime, size in to_index:
                cur.execute("DELETE FROM games WHERE rel_path = ?", (rel,))
                rows = _parse_pgn_file_headers(p)
                if rows:
                    cur.executemany(
                        "INSERT INTO games "
                        "(rel_path, byte_offset, byte_length, white, black, white_l, black_l, result, eco, year) "
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        [(rel, *r) for r in rows],
                    )
                cur.execute(
                    "INSERT OR REPLACE INTO indexed_files (rel_path, mtime, size) VALUES (?, ?, ?)",
                    (rel, mtime, size),
                )
    finally:
        conn.close()


def _query_disk_pgns_sync(
    index_db_path: Path,
    library_root: Path,
    *,
    player_a: str = "",
    player_b: str = "",
    ignore_colors: bool = False,
    result: str = "",
    eco: str = "",
    year_from: int | None = None,
    year_to: int | None = None,
    limit: int = 200,
) -> tuple[list[str], int]:
    where: list[str] = []
    params: list[Any] = []

    pa = player_a.strip().lower()
    pb = player_b.strip().lower()
    if ignore_colors:
        if pa and pb:
            where.append(
                "((white_l LIKE ? AND black_l LIKE ?) OR (white_l LIKE ? AND black_l LIKE ?))"
            )
            params.extend([f"%{pa}%", f"%{pb}%", f"%{pb}%", f"%{pa}%"])
        elif pa or pb:
            p = pa or pb
            where.append("(white_l LIKE ? OR black_l LIKE ?)")
            params.extend([f"%{p}%", f"%{p}%"])
    else:
        if pa:
            where.append("white_l LIKE ?")
            params.append(f"%{pa}%")
        if pb:
            where.append("black_l LIKE ?")
            params.append(f"%{pb}%")

    res_clean = result.strip()
    if res_clean in ("1-0", "0-1", "1/2-1/2"):
        where.append("result = ?")
        params.append(res_clean)

    eco_clean = eco.strip().upper()
    if eco_clean:
        where.append("eco LIKE ?")
        params.append(f"{eco_clean}%")

    if year_from is not None:
        where.append("year >= ?")
        params.append(year_from)
    if year_to is not None:
        where.append("year <= ?")
        params.append(year_to)

    fetch_limit = min(limit * 4, 2000)
    where_sql = (" WHERE " + " AND ".join(where)) if where else ""
    conn = sqlite3.connect(str(index_db_path))
    try:
        cur = conn.cursor()
        total = int(cur.execute(f"SELECT COUNT(*) FROM games{where_sql}", params).fetchone()[0])
        if total == 0:
            return [], 0
        rows = cur.execute(
            f"SELECT rel_path, byte_offset, byte_length FROM games{where_sql} "
            "ORDER BY year DESC, id ASC LIMIT ?",
            [*params, fetch_limit],
        ).fetchall()
    finally:
        conn.close()

    # Group by file so each PGN file is opened only once
    by_file: dict[str, list[tuple[int, int, int]]] = {}
    for idx, (rel_path, offset, length) in enumerate(rows):
        by_file.setdefault(rel_path, []).append((idx, int(offset), int(length)))

    pgns_raw: list[str] = [""] * len(rows)
    root_resolved = library_root.resolve()
    for rel_path, spans in by_file.items():
        fpath = (root_resolved / rel_path).resolve()
        try:
            fpath.relative_to(root_resolved)
        except ValueError:
            continue
        if not fpath.is_file():
            continue
        try:
            with fpath.open("rb") as fh:
                for idx, offset, length in spans:
                    fh.seek(offset)
                    chunk = fh.read(length)
                    pgns_raw[idx] = chunk.decode("utf-8", errors="replace").strip()
        except OSError:
            continue

    seen_keys: set[str] = set()
    unique_pgns: list[str] = []
    for p in pgns_raw:
        if not p:
            continue
        key = pgn_dedup_key(p)
        if key in seen_keys:
            continue
        seen_keys.add(key)
        unique_pgns.append(p)
        if len(unique_pgns) >= limit:
            break

    return unique_pgns, total


async def ensure_library_index(index_db_path: Path, library_root: Path) -> None:
    async with _index_lock:
        await asyncio.to_thread(_sync_index_sync, index_db_path, library_root)


async def search_library_disk(
    index_db_path: Path,
    library_root: Path,
    *,
    player_a: str = "",
    player_b: str = "",
    ignore_colors: bool = False,
    result: str = "",
    eco: str = "",
    year_from: int | None = None,
    year_to: int | None = None,
    limit: int = 200,
) -> tuple[list[str], int]:
    await ensure_library_index(index_db_path, library_root)
    return await asyncio.to_thread(
        _query_disk_pgns_sync,
        index_db_path,
        library_root,
        player_a=player_a,
        player_b=player_b,
        ignore_colors=ignore_colors,
        result=result,
        eco=eco,
        year_from=year_from,
        year_to=year_to,
        limit=limit,
    )
