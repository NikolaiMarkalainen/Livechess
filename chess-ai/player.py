"""Plays one game on the chess server, started by the server itself:

    LIVECHESS_TOKEN=... python player.py ws://127.0.0.1:3001 GAME_ID LEVEL
"""

import json
import os
import sys
import time

import chess
from websockets.exceptions import ConnectionClosed
from websockets.sync.client import connect

from engine import LEVELS, Engine

# answering at once feels wrong, unless there is hardly any time left
SHORTEST_MOVE = 0.5
# plans for the game to last this many more moves
MOVES_LEFT = 25
# a game nobody comes back to is given up, the clocks might never have started
OPPONENT_TIMEOUT = 15 * 60


def to_move(data: dict) -> chess.Move:
    start, end = data["from"], data["to"]
    promotion = chess.PIECE_NAMES.index(data["promotion"]) if data.get("promotion") else None
    return chess.Move(
        chess.square(start["column"], start["row"]), chess.square(end["column"], end["row"]), promotion
    )


def to_message(move: chess.Move) -> dict:
    def position(square: int) -> dict:
        return {"row": chess.square_rank(square), "column": chess.square_file(square)}

    message = {"type": "move", "from": position(move.from_square), "to": position(move.to_square)}
    if move.promotion:
        message["promotion"] = chess.piece_name(move.promotion)
    return message


def play(url: str, game_id: str, level: str, token: str) -> None:
    engine = Engine(LEVELS[level])
    side = None
    answered = -1
    opponent_left = None

    with connect(url) as socket:
        socket.send(json.dumps({"type": "join", "token": token, "gameId": game_id}))
        while True:
            # the server pings all the time, so this never waits for long
            message = json.loads(socket.recv())
            if opponent_left and time.monotonic() - opponent_left > OPPONENT_TIMEOUT:
                return

            if message["type"] == "ping":
                socket.send(json.dumps({"type": "pong"}))
            elif message["type"] == "joined":
                side = message["side"]
            elif message["type"] == "error":
                sys.exit(f"The server refused the computer player: {message['error']}")
            elif message["type"] == "state":
                state = message["state"]
                if state.get("result"):
                    return
                opponent_left = None if state["opponentConnected"] else opponent_left or time.monotonic()

                moves = state["game"]["history"]
                turn = "white" if len(moves) % 2 == 0 else "black"
                # the same position is sent again when the opponent comes and goes
                if turn != side or len(moves) == answered:
                    continue
                answered = len(moves)
                board = chess.Board()
                for move in moves:
                    board.push(to_move(move))

                start = time.monotonic()
                budget = state["timeLeft"][side] / MOVES_LEFT
                move = engine.choose(board, budget)
                time.sleep(max(0.0, min(SHORTEST_MOVE, budget) - (time.monotonic() - start)))
                socket.send(json.dumps(to_message(move)))


if __name__ == "__main__":
    try:
        play(sys.argv[1], sys.argv[2], sys.argv[3], os.environ["LIVECHESS_TOKEN"])
    except (ConnectionClosed, KeyboardInterrupt):
        # the server stopped, and the game with it
        pass
