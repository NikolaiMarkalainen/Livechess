"""Scores positions in centipawns (a pawn is 100): material and where the pieces stand.

A score is a (middlegame, endgame, phase) tuple from white's side. The search keeps it up to date
move by move, which is much faster than adding up the whole board for every position.
"""

import chess

Score = tuple[int, int, int]

MIDDLEGAME_VALUES = {chess.PAWN: 90, chess.KNIGHT: 325, chess.BISHOP: 335, chess.ROOK: 480, chess.QUEEN: 950, chess.KING: 0}
ENDGAME_VALUES = {chess.PAWN: 115, chess.KNIGHT: 295, chess.BISHOP: 315, chess.ROOK: 530, chess.QUEEN: 950, chess.KING: 0}

# how much of the middlegame is left, 24 with all the pieces on the board
PHASES = {chess.PAWN: 0, chess.KNIGHT: 1, chess.BISHOP: 1, chess.ROOK: 2, chess.QUEEN: 4, chess.KING: 0}
FULL_PHASE = 24


def _placement(piece: int, square: int) -> tuple[int, int]:
    """Bonus for a white piece on the square, for the middlegame and the endgame."""
    file, rank = chess.square_file(square), chess.square_rank(square)
    # 0 in the corners, 6 on the four center squares
    center = min(file, 7 - file) + min(rank, 7 - rank)

    if piece == chess.PAWN:
        # the center pawns should step forward, the ones that shelter a castled king should not
        central = {3: 12, 4: 12, 2: 6, 5: 2}.get(file, -2)
        return central * min(rank - 1, 3) + 3 * max(rank - 3, 0) ** 2, 4 * max(rank - 1, 0) ** 2
    if piece == chess.KNIGHT:
        return 9 * center - 35 - (10 if rank == 0 else 0), 7 * center - 28
    if piece == chess.BISHOP:
        return 5 * center - 15 - (12 if rank == 0 else 0), 4 * center - 12
    if piece == chess.ROOK:
        return (20 if rank == 6 else 0) + (8 if rank == 0 and file in (3, 4) else 0), 10 if rank == 6 else 0
    if piece == chess.QUEEN:
        return 2 * center - 6, 6 * center - 18
    # the king hides in a corner until the endgame, then it's needed in the center
    shelter = {0: 20, 1: 30, 2: 10, 3: -10, 4: 0, 5: -5, 6: 35, 7: 20}[file]
    return shelter - 30 * min(rank, 4), 12 * center - 36


def _build_table() -> list[list[list[Score]]]:
    """Score of every piece on every square, TABLE[color][piece][square]. Black's are negative."""
    table: list[list[list[Score]]] = [[[(0, 0, 0)] * 64 for _ in range(7)] for _ in range(2)]
    for piece in chess.PIECE_TYPES:
        for square in chess.SQUARES:
            middle, end = _placement(piece, square)
            middle += MIDDLEGAME_VALUES[piece]
            end += ENDGAME_VALUES[piece]
            table[chess.WHITE][piece][square] = (middle, end, PHASES[piece])
            table[chess.BLACK][piece][chess.square_mirror(square)] = (-middle, -end, PHASES[piece])
    return table


TABLE = _build_table()


def board_score(board: chess.Board) -> Score:
    """Adds up the whole board."""
    middle = end = phase = 0
    for square, piece in board.piece_map().items():
        m, e, p = TABLE[piece.color][piece.piece_type][square]
        middle, end, phase = middle + m, end + e, phase + p
    return middle, end, phase


def score_after(board: chess.Board, move: chess.Move, score: Score) -> Score:
    """Score after the move, which has not been played on the board yet."""
    color = board.turn
    own = TABLE[color]
    piece = board.piece_type_at(move.from_square)
    old = own[piece][move.from_square]
    new = own[move.promotion or piece][move.to_square]
    middle = score[0] + new[0] - old[0]
    end = score[1] + new[1] - old[1]
    phase = score[2] + new[2] - old[2]

    captured_square = move.to_square
    captured = board.piece_type_at(captured_square)
    if piece == chess.PAWN and not captured and chess.square_file(move.from_square) != chess.square_file(move.to_square):
        # en passant, the captured pawn is beside the moving one
        captured = chess.PAWN
        captured_square = chess.square(chess.square_file(move.to_square), chess.square_rank(move.from_square))
    if captured:
        lost = TABLE[not color][captured][captured_square]
        middle, end, phase = middle - lost[0], end - lost[1], phase - lost[2]

    if piece == chess.KING and abs(move.from_square - move.to_square) == 2:
        kingside = move.to_square > move.from_square
        old = own[chess.ROOK][move.from_square + (3 if kingside else -4)]
        new = own[chess.ROOK][move.from_square + (1 if kingside else -1)]
        middle, end = middle + new[0] - old[0], end + new[1] - old[1]
    return middle, end, phase


def evaluate(score: Score, turn: chess.Color) -> int:
    """One number from the side to move, sliding from middlegame to endgame as pieces leave the board."""
    middle, end, phase = score
    phase = min(phase, FULL_PHASE)
    value = (middle * phase + end * (FULL_PHASE - phase)) // FULL_PHASE
    return value if turn == chess.WHITE else -value
