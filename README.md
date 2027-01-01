# Livechess
Live chess websocket communication reconnectivity and logic vanilla TS

- `chess-frontend` the game in the browser, online or two players on the same screen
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

Start an online game and send the link to the other player. A browser always gets its own side back, so to try both sides alone open the link in a private window.

Games are kept in memory, so restarting the server ends them.

## Tests

`npm test` in `chess-server` tests the rules and the server, and `.venv/bin/python -m unittest discover tests` in `chess-ai` tests the computer.
