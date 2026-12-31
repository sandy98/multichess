# -*- coding: utf-8 -*-
"""FIDE standard ELO rating calculation engine for 4Knights Chess Club.

Implements FIDE Rating Regulations (B.02, effective March 2024):
- Expected score with FIDE's 400-point rating difference cap.
- K-factor tiers:
    * K = 40 for players with fewer than 30 rated games (provisional period)
    * K = 20 for established players whose rating has never reached 2400
    * K = 10 once a player's rating has reached 2400 (even if it later drops)
- Rating floor at 1400.
"""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP

FIDE_RATING_FLOOR = 1400
FIDE_MAX_DIFF = 400
FIDE_PROVISIONAL_GAMES = 30
FIDE_MASTER_THRESHOLD = 2400
MIN_RATED_PLIES = 2  # Both sides must make at least 1 move (< 2 plies = aborted)

RESULT_SCORES: dict[str, tuple[float, float]] = {
    "1-0": (1.0, 0.0),
    "0-1": (0.0, 1.0),
    "1/2-1/2": (0.5, 0.5),
}


@dataclass(frozen=True)
class EloUpdate:
    white_before: int
    black_before: int
    white_delta: int
    black_delta: int
    white_after: int
    black_after: int
    white_k: int
    black_k: int


def _round_half_away_from_zero(value: float) -> int:
    """Round half away from zero (FIDE standard rounding)."""
    return int(Decimal(str(value)).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def fide_k_factor(elo: int, rated_games: int = 0, peak_elo: int | None = None) -> int:
    """Return FIDE standard K-factor (40, 20, or 10)."""
    effective_peak = max(int(elo), int(peak_elo) if peak_elo is not None else int(elo))
    if effective_peak >= FIDE_MASTER_THRESHOLD:
        return 10
    if int(rated_games) < FIDE_PROVISIONAL_GAMES:
        return 40
    return 20


def fide_expected_score(rating_a: int, rating_b: int) -> float:
    """Return FIDE expected score for player A against player B (with 400-pt cap)."""
    diff = max(-FIDE_MAX_DIFF, min(FIDE_MAX_DIFF, int(rating_b) - int(rating_a)))
    return 1.0 / (1.0 + 10.0 ** (diff / 400.0))


def fide_player_update(
    rating_a: int,
    rating_b: int,
    score_a: float,
    *,
    rated_games_a: int = 0,
    peak_elo_a: int | None = None,
    floor: int = FIDE_RATING_FLOOR,
) -> tuple[int, int, int]:
    """Compute (delta, new_rating, k_used) for player A under FIDE standard rules."""
    ra = int(rating_a)
    rb = int(rating_b)
    k = fide_k_factor(ra, rated_games=rated_games_a, peak_elo=peak_elo_a)
    expected = fide_expected_score(ra, rb)
    raw_delta = _round_half_away_from_zero(k * (score_a - expected))
    new_rating = max(floor, ra + raw_delta)
    actual_delta = new_rating - ra
    return actual_delta, new_rating, k


def calculate_fide_game_elo(
    white_elo: int,
    black_elo: int,
    result: str,
    *,
    white_rated_games: int = 0,
    black_rated_games: int = 0,
    white_peak_elo: int | None = None,
    black_peak_elo: int | None = None,
    floor: int = FIDE_RATING_FLOOR,
) -> EloUpdate:
    """Compute FIDE standard ELO updates for both players after a rated game."""
    scores = RESULT_SCORES.get(result)
    if scores is None:
        raise ValueError(f"Unsupported game result for ELO calculation: {result!r}")
    score_w, score_b = scores
    w_before = int(white_elo)
    b_before = int(black_elo)
    w_delta, w_after, w_k = fide_player_update(
        w_before,
        b_before,
        score_w,
        rated_games_a=white_rated_games,
        peak_elo_a=white_peak_elo,
        floor=floor,
    )
    b_delta, b_after, b_k = fide_player_update(
        b_before,
        w_before,
        score_b,
        rated_games_a=black_rated_games,
        peak_elo_a=black_peak_elo,
        floor=floor,
    )
    return EloUpdate(
        white_before=w_before,
        black_before=b_before,
        white_delta=w_delta,
        black_delta=b_delta,
        white_after=w_after,
        black_after=b_after,
        white_k=w_k,
        black_k=b_k,
    )
