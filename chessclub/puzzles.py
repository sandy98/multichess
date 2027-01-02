# -*- coding: utf-8 -*-
"""Ultra-fast random byte-seek loader for the Lichess puzzle CSV database."""

from __future__ import annotations

import asyncio
import csv
import io
import random
from pathlib import Path
from typing import Any

DIFFICULTY_RANGES: dict[str, tuple[int, int]] = {
    "any": (0, 9999),
    "beginner": (0, 1200),
    "intermediate": (1200, 1600),
    "advanced": (1600, 2000),
    "master": (2000, 9999),
}

POPULAR_THEMES: tuple[str, ...] = (
    "mateIn1",
    "mateIn2",
    "mateIn3",
    "fork",
    "pin",
    "skewer",
    "discoveredAttack",
    "sacrifice",
    "backRankMate",
    "smotheredMate",
    "deflection",
    "attraction",
    "endgame",
    "middlegame",
    "opening",
    "promotion",
    "hangingPiece",
    "trappedPiece",
    "quietMove",
)


def _find_csv(puzzles_dir: Path) -> Path | None:
    if not puzzles_dir.is_dir():
        return None
    preferred = puzzles_dir / "lichess_db_puzzle.csv"
    if preferred.is_file():
        return preferred
    for p in sorted(puzzles_dir.glob("*.csv")):
        if p.is_file():
            return p
    return None


def _parse_puzzle_row(raw_line: str) -> dict[str, Any] | None:
    line = raw_line.strip()
    if not line or line.startswith("PuzzleId,"):
        return None
    try:
        cols = next(csv.reader(io.StringIO(line)))
    except Exception:
        return None
    if len(cols) < 8:
        return None
    puzzle_id = cols[0].strip()
    fen = cols[1].strip()
    moves = [m.strip() for m in cols[2].strip().split() if m.strip()]
    if not puzzle_id or not fen or len(moves) < 2:
        return None
    try:
        rating = int(cols[3])
    except ValueError:
        return None
    try:
        popularity = int(cols[5])
    except ValueError:
        popularity = 0
    themes = [t for t in cols[7].strip().split() if t]
    game_url = cols[8].strip() if len(cols) > 8 else ""
    opening_tags = [t for t in cols[9].strip().split() if t] if len(cols) > 9 else []
    return {
        "id": puzzle_id,
        "fen": fen,
        "moves": moves,
        "rating": rating,
        "popularity": popularity,
        "themes": themes,
        "game_url": game_url,
        "opening_tags": opening_tags,
    }


def _sample_puzzle_sync(
    puzzles_dir: Path,
    *,
    difficulty: str = "any",
    theme: str = "",
    min_popularity: int = 75,
    exclude_ids: set[str] | None = None,
) -> dict[str, Any] | None:
    csv_path = _find_csv(puzzles_dir)
    if csv_path is None:
        return None
    try:
        file_size = csv_path.stat().st_size
    except OSError:
        return None
    if file_size < 64:
        return None

    diff_key = difficulty.strip().lower()
    min_r, max_r = DIFFICULTY_RANGES.get(diff_key, DIFFICULTY_RANGES["any"])
    theme_clean = theme.strip()
    excluded = exclude_ids or set()

    # For rare themes + narrow rating bands, allow more jumps; still finishes in <20 ms
    max_jumps = 35 if theme_clean else 15
    lines_per_jump = 180 if theme_clean else 80
    fallback_candidate: dict[str, Any] | None = None

    try:
        with csv_path.open("rb") as fh:
            for _ in range(max_jumps):
                offset = random.randint(0, max(0, file_size - 4096))
                fh.seek(offset)
                if offset > 0:
                    # Discard partial line
                    fh.readline()
                for _ in range(lines_per_jump):
                    raw = fh.readline()
                    if not raw:
                        break
                    # Fast pre-filter on raw bytes before CSV parsing
                    if theme_clean and theme_clean.encode("ascii", errors="ignore") not in raw:
                        continue
                    try:
                        text = raw.decode("utf-8", errors="ignore")
                    except Exception:
                        continue
                    puz = _parse_puzzle_row(text)
                    if puz is None:
                        continue
                    if puz["id"] in excluded:
                        continue
                    if not (min_r <= puz["rating"] <= max_r):
                        continue
                    if theme_clean and theme_clean not in puz["themes"]:
                        continue
                    if puz["popularity"] >= min_popularity:
                        return puz
                    if fallback_candidate is None:
                        fallback_candidate = puz
    except OSError:
        return None

    return fallback_candidate


async def get_random_puzzle(
    puzzles_dir: Path,
    *,
    difficulty: str = "any",
    theme: str = "",
    exclude_ids: set[str] | None = None,
) -> dict[str, Any] | None:
    return await asyncio.to_thread(
        _sample_puzzle_sync,
        puzzles_dir,
        difficulty=difficulty,
        theme=theme,
        exclude_ids=exclude_ids,
    )
