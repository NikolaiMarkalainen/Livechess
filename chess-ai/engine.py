"""Picks moves by looking ahead: alpha-beta search on top of python-chess."""

import random
import time
from dataclasses import dataclass

import chess

from evaluation import Score, board_score, evaluate, score_after

MATE = 100_000
# scores above this mean a forced checkmate
MATE_FOUND = MATE - 1000
MAX_DEPTH = 64
MAX_TABLE_SIZE = 1_000_000

# fewer pieces than this left is an endgame, see where it is used
NULL_MOVE_PHASE = 8

EXACT, AT_LEAST, AT_MOST = range(3)


@dataclass(frozen=True)
class Level:
    """How well the computer plays."""

    # moves it looks ahead, before following captures to their end
    depth: int
    seconds: float
    # picks randomly among the moves that are at most this much worse than the best one
    margin: int = 0


LEVELS = {
    "easy": Level(depth=1, seconds=1, margin=120),
    "medium": Level(depth=2, seconds=2, margin=25),
    "hard": Level(depth=MAX_DEPTH, seconds=3),
}

# hard picks its first moves like this, so that games don't all start the same
OPENING = Level(depth=3, seconds=2, margin=15)
OPENING_PLIES = 6


class OutOfTime(Exception):
    pass


class Engine:
    def __init__(self, level: Level):
        self.level = level
        self.nodes = 0
        self.depth = 0
        # what earlier searches found: position -> (depth, bound, value, best move)
        self._table: dict = {}
        self._history: dict[tuple[int, int], int] = {}
        self._killers: list[list[chess.Move | None]] = []
        self._seen: dict = {}
        self._deadline = 0.0
        self._best: chess.Move | None = None

    def choose(self, board: chess.Board, seconds: float | None = None) -> chess.Move:
        """Best move found within the time. The game must not be over."""
        level = self.level
        if level.margin == 0 and board.ply() < OPENING_PLIES:
            level = OPENING
        limit = level.seconds if seconds is None else min(seconds, level.seconds)
        self._deadline = time.perf_counter() + limit
        self.nodes = 0
        self.depth = 0
        self._history.clear()
        self._killers = [[None, None] for _ in range(MAX_DEPTH * 4)]
        if len(self._table) > MAX_TABLE_SIZE:
            self._table.clear()

        # something legal to play even when there is no time to search
        best = next(iter(board.legal_moves))
        earlier = self._earlier_positions(board)
        for depth in range(1, level.depth + 1):
            # running out of time leaves the board in the middle of a line, so each round has its own
            working = board.copy()
            self._seen = dict(earlier)
            self._best = None
            try:
                value = self._search(working, depth, -MATE, MATE, 0, board_score(board), False)
            except OutOfTime:
                # the earlier best is searched first, so anything found after it is better
                best = self._best or best
                break
            best = self._best or best
            self.depth = depth
            # a forced mate was found, looking further can't improve it
            if abs(value) > MATE_FOUND:
                return best
        if level.margin:
            best = self._vary(board, best, level, earlier)
        return best

    def _vary(self, board: chess.Board, best: chess.Move, level: Level, earlier: dict) -> chess.Move:
        """Any of the moves that are almost as good as the best one."""
        score = board_score(board)
        values: list[tuple[int, chess.Move]] = []
        try:
            for move in board.legal_moves:
                working = board.copy()
                self._seen = dict(earlier)
                self._seen[board._transposition_key()] = 1
                after = score_after(working, move, score)
                working.push(move)
                values.append((-self._search(working, level.depth - 1, -MATE, MATE, 1, after, False), move))
        except OutOfTime:
            return best
        top = max(value for value, _ in values)
        return random.choice([move for value, move in values if value >= top - level.margin])

    @staticmethod
    def _earlier_positions(board: chess.Board) -> dict:
        """Positions already played that could come back."""
        earlier: dict = {}
        replay = board.copy()
        while replay.move_stack and replay.halfmove_clock > 0:
            replay.pop()
            earlier[replay._transposition_key()] = 1
        return earlier

    def _tick(self) -> None:
        self.nodes += 1
        if self.nodes % 128 == 0 and time.perf_counter() > self._deadline:
            raise OutOfTime

    def _search(
        self, board: chess.Board, depth: int, alpha: int, beta: int, ply: int, score: Score, allow_null: bool
    ) -> int:
        """Value of the position for the side to move, exact only between alpha and beta."""
        self._tick()
        key = board._transposition_key()
        if ply > 0:
            # a position that came up before can be repeated again, so it counts as a draw already
            if self._seen.get(key) or board.is_insufficient_material():
                return 0
            if board.halfmove_clock >= 100 and any(board.legal_moves):
                return 0

        in_check = board.is_check()
        if in_check:
            depth += 1
        if depth <= 0 or ply >= MAX_DEPTH * 2:
            return self._follow_captures(board, alpha, beta, ply, score)

        found = self._table.get(key)
        table_move = None
        if found:
            found_depth, bound, value, table_move = found
            if ply > 0 and found_depth >= depth:
                value = _from_table(value, ply)
                if bound == EXACT or (bound == AT_LEAST and value >= beta) or (bound == AT_MOST and value <= alpha):
                    return value

        # if passing the turn is still good enough, a real move will be too. Not in the endgame,
        # where having to move can be what loses
        if allow_null and depth >= 3 and not in_check and score[2] > NULL_MOVE_PHASE and evaluate(score, board.turn) >= beta:
            board.push(chess.Move.null())
            value = -self._search(board, depth - 3, -beta, -beta + 1, ply + 1, score, False)
            board.pop()
            if value >= beta and value < MATE_FOUND:
                return value

        self._seen[key] = self._seen.get(key, 0) + 1
        best_value = -MATE
        best_move = None
        start_alpha = alpha
        killers = self._killers[ply]
        for index, move in enumerate(self._ordered(board, table_move, killers)):
            quiet = not board.is_capture(move) and not move.promotion
            after = score_after(board, move, score)
            board.push(move)
            if index == 0:
                value = -self._search(board, depth - 1, -beta, -alpha, ply + 1, after, True)
            else:
                # later moves are rarely the best, so only check that they aren't, and less deeply
                less = 1 if index >= 4 and depth >= 3 and quiet and not in_check else 0
                value = -self._search(board, depth - 1 - less, -alpha - 1, -alpha, ply + 1, after, True)
                if value > alpha and (less or value < beta):
                    value = -self._search(board, depth - 1, -beta, -alpha, ply + 1, after, True)
            board.pop()

            if value > best_value:
                best_value = value
                best_move = move
                if ply == 0:
                    self._best = move
            alpha = max(alpha, value)
            if alpha >= beta:
                if quiet:
                    if killers[0] != move:
                        killers[:] = [move, killers[0]]
                    squares = (move.from_square, move.to_square)
                    self._history[squares] = self._history.get(squares, 0) + depth * depth
                break
        self._seen[key] -= 1

        if best_move is None:
            # no legal moves, a quicker mate is worth more
            return -MATE + ply if in_check else 0
        bound = AT_LEAST if best_value >= beta else EXACT if best_value > start_alpha else AT_MOST
        self._table[key] = (depth, bound, _to_table(best_value, ply), best_move)
        return best_value

    def _follow_captures(self, board: chess.Board, alpha: int, beta: int, ply: int, score: Score) -> int:
        """Plays out the captures, so a position isn't judged in the middle of an exchange."""
        self._tick()
        in_check = board.is_check()
        if in_check:
            best = -MATE + ply
            moves = self._ordered(board, None, (None, None))
        else:
            # nobody has to capture, so the position is worth at least what it is now
            best = evaluate(score, board.turn)
            if best >= beta:
                return best
            alpha = max(alpha, best)
            moves = sorted(board.generate_legal_captures(), key=lambda m: _capture_order(board, m), reverse=True)
        for move in moves:
            after = score_after(board, move, score)
            board.push(move)
            value = -self._follow_captures(board, -beta, -alpha, ply + 1, after)
            board.pop()
            best = max(best, value)
            alpha = max(alpha, value)
            if alpha >= beta:
                break
        return best

    def _ordered(self, board: chess.Board, table_move: chess.Move | None, killers) -> list[chess.Move]:
        """Most promising moves first, the search skips much more when the best one comes early."""

        def order(move: chess.Move) -> int:
            if move == table_move:
                return 10_000_000
            if board.is_capture(move) or move.promotion:
                return 5_000_000 + _capture_order(board, move)
            if move in killers:
                return 4_000_000
            return min(self._history.get((move.from_square, move.to_square), 0), 3_000_000)

        return sorted(board.legal_moves, key=order, reverse=True)


def _capture_order(board: chess.Board, move: chess.Move) -> int:
    """Biggest piece taken by the smallest one first."""
    captured = board.piece_type_at(move.to_square) or chess.PAWN
    return 10 * (captured + (move.promotion or 0)) - board.piece_type_at(move.from_square)


def _to_table(value: int, ply: int) -> int:
    """Mates are counted from the start of the search, the table needs them from the position itself."""
    if value > MATE_FOUND:
        return value + ply
    if value < -MATE_FOUND:
        return value - ply
    return value


def _from_table(value: int, ply: int) -> int:
    if value > MATE_FOUND:
        return value - ply
    if value < -MATE_FOUND:
        return value + ply
    return value
