# -*- coding: utf-8 -*-
"""Unit and integration tests for FIDE ELO calculation and Play Lounge rated games."""

import asyncio
import os
import tempfile
import unittest

from oxi.model import Field, OxiDB, OxiModel

from elo import (
    FIDE_RATING_FLOOR,
    calculate_fide_game_elo,
    fide_expected_score,
    fide_k_factor,
)
from lounge import LoungeManager, make_saved_game_model


class _FakeWS:
    def __init__(self):
        self.closed = False
        self.sent = []

    async def send_json(self, payload):
        self.sent.append(payload)


class TestFideElo(unittest.TestCase):
    def test_k_factor_tiers(self):
        self.assertEqual(fide_k_factor(1600, rated_games=0), 40)
        self.assertEqual(fide_k_factor(1600, rated_games=29), 40)
        self.assertEqual(fide_k_factor(1600, rated_games=30), 20)
        self.assertEqual(fide_k_factor(2399, rated_games=50, peak_elo=2399), 20)
        self.assertEqual(fide_k_factor(2400, rated_games=50, peak_elo=2400), 10)
        # Once 2400 is reached, K stays 10 even if rating drops below 2400
        self.assertEqual(fide_k_factor(2360, rated_games=50, peak_elo=2405), 10)

    def test_expected_score_400_cap(self):
        self.assertAlmostEqual(fide_expected_score(1600, 1600), 0.5, places=6)
        self.assertAlmostEqual(
            fide_expected_score(1600, 2200),
            fide_expected_score(1600, 2000),
            places=9,
        )
        self.assertAlmostEqual(
            fide_expected_score(2200, 1600),
            fide_expected_score(2000, 1600),
            places=9,
        )

    def test_equal_provisional_game(self):
        upd = calculate_fide_game_elo(1600, 1600, "1-0")
        self.assertEqual(upd.white_k, 40)
        self.assertEqual(upd.black_k, 40)
        self.assertEqual(upd.white_delta, 20)
        self.assertEqual(upd.black_delta, -20)
        self.assertEqual(upd.white_after, 1620)
        self.assertEqual(upd.black_after, 1580)

        draw = calculate_fide_game_elo(1600, 1600, "1/2-1/2")
        self.assertEqual(draw.white_delta, 0)
        self.assertEqual(draw.black_delta, 0)

    def test_asymmetric_k_factors(self):
        # Provisional White (K=40) beats established Black (K=20)
        upd = calculate_fide_game_elo(
            1600,
            1600,
            "1-0",
            white_rated_games=5,
            black_rated_games=40,
        )
        self.assertEqual(upd.white_delta, 20)
        self.assertEqual(upd.black_delta, -10)
        self.assertEqual(upd.white_after, 1620)
        self.assertEqual(upd.black_after, 1590)

    def test_fide_rating_floor(self):
        upd = calculate_fide_game_elo(1405, 1405, "0-1")
        self.assertEqual(upd.white_after, FIDE_RATING_FLOOR)
        self.assertEqual(upd.white_delta, -5)
        self.assertEqual(upd.black_after, 1425)
        self.assertEqual(upd.black_delta, 20)


class TestLoungeRatedIntegration(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self._tmpdir = tempfile.TemporaryDirectory()
        db_path = os.path.join(self._tmpdir.name, "test.sqlite")
        self.db = OxiDB(db_path)

        class TestUser(OxiModel):
            __db__ = self.db
            __table__ = "users"

            id: int = Field(primary_key=True, auto_increment=True)
            fullname: str = Field(required=True)
            nickname: str = Field(required=True, unique=True)
            email: str = Field(required=True, unique=True)
            elo: int = Field(default=1600)
            rated_games: int = Field(default=0)
            peak_elo: int = Field(default=1600)

        self.User = TestUser
        self.SavedGame = make_saved_game_model(self.db)
        await self.User.create_table()
        await self.SavedGame.create_table()

        self.u1 = await self.User.create(fullname="Alice", nickname="alice", email="a@test.com", elo=1600)
        self.u2 = await self.User.create(fullname="Bob", nickname="bob", email="b@test.com", elo=1600)
        self.mgr = LoungeManager(self.SavedGame, user_model=self.User)

    async def asyncTearDown(self):
        await self.mgr.stop_background_tasks()
        self._tmpdir.cleanup()

    async def _connect_user(self, user):
        ws = _FakeWS()
        conn = await self.mgr.connect(
            ws=ws,
            player_key=f"user:{user.id}",
            name=user.fullname,
            nickname=user.nickname,
            is_guest=False,
            elo=user.elo,
        )
        return conn, ws

    async def _connect_guest(self, num="001"):
        ws = _FakeWS()
        conn = await self.mgr.connect(
            ws=ws,
            player_key=f"guest:{num}",
            name=f"Guest {num}",
            nickname=f"guest_{num}",
            is_guest=True,
            elo=None,
        )
        return conn, ws

    async def test_guest_and_untimed_restrictions(self):
        guest, guest_ws = await self._connect_guest("042")
        alice, _ = await self._connect_user(self.u1)

        # Guest trying to create rated -> forced to unrated
        await self.mgr.handle_message(guest, {"type": "create_table", "time_control": "5+0", "color": "w", "rated": True})
        self.assertFalse(self.mgr.tables[guest.table_id].rated)

        # Registered user creating untimed rated -> forced to unrated
        await self.mgr.handle_message(alice, {"type": "create_table", "time_control": "untimed", "color": "w", "rated": True})
        self.assertFalse(self.mgr.tables[alice.table_id].rated)

        # Registered user creating timed rated -> rated=True, guest blocked from joining
        await self.mgr.handle_message(alice, {"type": "create_table", "time_control": "5+0", "color": "w", "rated": True})
        tid = alice.table_id
        self.assertTrue(self.mgr.tables[tid].rated)

        guest_ws.sent.clear()
        await self.mgr.handle_message(guest, {"type": "join_table", "table_id": tid})
        self.assertTrue(any(m.get("type") == "error" and m.get("code") == "rated_requires_account" for m in guest_ws.sent))
        self.assertEqual(self.mgr.tables[tid].status, "waiting")

    async def test_aborted_under_2_plies_not_rated(self):
        alice, _ = await self._connect_user(self.u1)
        bob, _ = await self._connect_user(self.u2)

        await self.mgr.handle_message(alice, {"type": "create_table", "time_control": "5+0", "color": "w", "rated": True})
        tid = alice.table_id
        await self.mgr.handle_message(bob, {"type": "join_table", "table_id": tid})
        # Only 1 ply played, then Black resigns
        await self.mgr.handle_message(alice, {"type": "make_move", "table_id": tid, "uci": "e2e4", "san": "e4"})
        await self.mgr.handle_message(bob, {"type": "resign", "table_id": tid})

        saved = await self.SavedGame.all()
        self.assertEqual(len(saved), 1)
        self.assertEqual(saved[0].rated, 0)
        self.assertEqual(saved[0].white_elo_variation, 0)
        self.assertEqual(saved[0].black_elo_variation, 0)

        u1_after = await self.User.get(self.u1.id)
        u2_after = await self.User.get(self.u2.id)
        self.assertEqual(u1_after.elo, 1600)
        self.assertEqual(u2_after.elo, 1600)
        self.assertEqual(u1_after.rated_games, 0)

    async def test_rated_game_updates_elo_and_rematch(self):
        alice, alice_ws = await self._connect_user(self.u1)
        bob, _ = await self._connect_user(self.u2)

        await self.mgr.handle_message(alice, {"type": "create_table", "time_control": "5+0", "color": "w", "rated": True})
        tid = alice.table_id
        await self.mgr.handle_message(bob, {"type": "join_table", "table_id": tid})
        await self.mgr.handle_message(alice, {"type": "make_move", "table_id": tid, "uci": "e2e4", "san": "e4"})
        await self.mgr.handle_message(bob, {"type": "make_move", "table_id": tid, "uci": "e7e5", "san": "e5"})
        await self.mgr.handle_message(bob, {"type": "resign", "table_id": tid})

        u1_after = await self.User.get(self.u1.id)
        u2_after = await self.User.get(self.u2.id)
        self.assertEqual(u1_after.elo, 1620)
        self.assertEqual(u2_after.elo, 1580)
        self.assertEqual(u1_after.rated_games, 1)
        self.assertEqual(u2_after.rated_games, 1)
        self.assertEqual(u1_after.peak_elo, 1620)
        self.assertEqual(u2_after.peak_elo, 1600)
        # Live connections synced
        self.assertEqual(alice.elo, 1620)
        self.assertEqual(bob.elo, 1580)

        saved = await self.SavedGame.all()
        self.assertEqual(len(saved), 1)
        self.assertEqual(saved[0].rated, 1)
        self.assertEqual(saved[0].white_elo, 1600)
        self.assertEqual(saved[0].black_elo, 1600)
        self.assertEqual(saved[0].white_elo_variation, 20)
        self.assertEqual(saved[0].black_elo_variation, -20)
        self.assertIn('[WhiteElo "1600"]', saved[0].pgn)
        self.assertIn('[BlackElo "1600"]', saved[0].pgn)

        # Verify game_over broadcast carried ELO variations
        go_msgs = [m for m in alice_ws.sent if m.get("type") == "game_over"]
        self.assertEqual(len(go_msgs), 1)
        self.assertTrue(go_msgs[0]["rated"])
        self.assertEqual(go_msgs[0]["white_elo_variation"], 20)
        self.assertEqual(go_msgs[0]["black_elo_variation"], -20)

        # Rematch inherits rated=True and swapped colors with updated ratings
        await self.mgr.handle_message(alice, {"type": "offer_rematch", "table_id": tid})
        await self.mgr.handle_message(bob, {"type": "accept_rematch", "table_id": tid})
        rematch = self.mgr.tables[alice.table_id]
        self.assertTrue(rematch.rated)
        self.assertEqual(rematch.white["elo"], 1580)
        self.assertEqual(rematch.black["elo"], 1620)


if __name__ == "__main__":
    unittest.main()
