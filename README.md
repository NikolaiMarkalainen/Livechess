# Livechess
Live chess websocket communication reconnectivity and logic vanilla TS

- `chess-frontend` the game in the browser, online, against the computer or two players on the same screen
- `chess-server` websocket server that runs the online games, their clocks and reconnecting
- `chess-ai` the computer opponent, a Python search engine on top of python-chess
- `shared` chess rules and message types used by both

## Running

Needs Node 24 or newer. Run `npm install` once in both `chess-server` and `chess-frontend`, then `npm run dev` in both and open the address the frontend prints.

The computer opponent needs Python 3.10 or newer, and is started by the server:

```bash
cd chess-ai
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

On Debian and Ubuntu, install the `python3-venv` package first if creating the environment fails. Set `CHESS_AI_PYTHON` to use a Python from somewhere else. Everything else works without the computer opponent installed.

Start an online game and send the link to the other player. A browser always gets its own side back, so to try both sides alone open the link in a private window.

Games are kept in memory, so restarting the server ends them.

## Computer opponent

Choose Computer on the start screen, then a level:

| Level | How it plays |
|---|---|
| Easy | Looks one move ahead and often picks a weaker move |
| Medium | Looks two moves ahead, with a little variation |
| Hard | Looks as far as it can in up to 3 seconds, usually 5-6 moves |

Moves are counted for each side, so two moves ahead is one move and the answer to it. On every level it also follows captures to their end.

`python-chess` supplies the legal moves, the thinking is our own:

- `engine.py` searches with alpha-beta, going one move deeper at a time until the time is up. It remembers positions it has already seen, and looks at the most promising moves first.
- `evaluation.py` scores a position by material and where the pieces stand, sliding from middlegame to endgame values as pieces leave the board.
- `player.py` connects the engine to the server.

The server starts one Python process for each computer game, at most four at a time. It joins over the websocket like any other player, so the server checks its moves and runs its clock too.

## Tests

`npm test` in `chess-server` tests the rules and the server, and `.venv/bin/python -m unittest discover tests` in `chess-ai` tests the computer.
