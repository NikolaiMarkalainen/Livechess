import random
import time
import unittest

import chess

from engine import LEVELS, Engine, Level
from evaluation import board_score, score_after


class EvaluationTest(unittest.TestCase):
    def test_score_is_kept_up_to_date(self):
        rng = random.Random(1)
        for _ in range(60):
            board = chess.Board()
            score = board_score(board)
            self.assertEqual(score[:2], (0, 0))
            while not board.is_game_over():
                move = rng.choice(list(board.legal_moves))
                score = score_after(board, move, score)
                board.push(move)
                self.assertEqual(score, board_score(board), board.fen())


class EngineTest(unittest.TestCase):
    def choose(self, fen: str, level: Level = Level(depth=64, seconds=2)) -> str:
        board = chess.Board(fen)
        move = Engine(level).choose(board)
        self.assertIn(move, board.legal_moves)
        return board.san(move)

    def test_mate_in_one_on_every_level(self):
        for level in LEVELS.values():
            self.assertEqual(self.choose("6k1/5ppp/8/8/8/8/8/K2R4 w - - 0 20", level), "Rd8#")

    def test_mate_in_two(self):
        self.assertEqual(self.choose("kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 20"), "Ra6")

    def test_takes_a_free_queen(self):
        self.assertEqual(self.choose("4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 20", LEVELS["medium"]), "Nxd5")

    def test_leaves_a_protected_pawn(self):
        self.assertNotEqual(self.choose("4k3/8/2p5/3p4/8/8/3Q4/4K3 w - - 0 20"), "Qxd5")

    def test_promotes(self):
        self.assertEqual(self.choose("8/P6k/8/8/8/8/8/K7 w - - 0 50"), "a8=Q")

    def test_wins_without_repeating(self):
        # a queen up with the same position twice already, so going back would throw the win away
        board = chess.Board("7k/8/8/8/8/8/8/KQ6 w - - 0 50")
        for uci in ["b1c1", "h8g7", "c1b1", "g7h8"]:
            board.push_uci(uci)
        engine = Engine(Level(depth=64, seconds=0.3))
        for _ in range(60):
            if board.is_game_over(claim_draw=True):
                break
            board.push(engine.choose(board))
        self.assertTrue(board.is_checkmate(), board.fen())

    def test_takes_a_draw_when_losing(self):
        # white is far behind, but the queen can check between e8 and h5 forever
        board = chess.Board("6k1/6p1/8/7Q/8/6q1/1r6/7K w - - 0 50")
        engine = Engine(Level(depth=64, seconds=0.3))
        for _ in range(40):
            if board.is_repetition(3):
                break
            board.push(engine.choose(board))
        self.assertTrue(board.is_repetition(3), board.fen())

    def test_keeps_to_the_time(self):
        board = chess.Board("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 20")
        for seconds in (0.0, 0.05, 0.5):
            start = time.perf_counter()
            move = Engine(LEVELS["hard"]).choose(board, seconds)
            self.assertLess(time.perf_counter() - start, seconds + 0.3)
            self.assertIn(move, board.legal_moves)

    def test_does_not_change_the_board(self):
        board = chess.Board()
        Engine(Level(depth=2, seconds=5)).choose(board)
        self.assertEqual(board, chess.Board())


if __name__ == "__main__":
    unittest.main()
