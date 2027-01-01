import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { WebSocket, type WebSocketServer } from "ws";
import { type ClientMessage, type OnlineState, REPLACED, type ServerMessage } from "../../shared/messages.ts";
import { isComputerInstalled } from "../src/computer.ts";
import { OnlineGame } from "../src/onlineGame.ts";
import { startServer } from "../src/server.ts";

let server: WebSocketServer;
let url: string;

before(async () => {
  server = await startServer({ port: 0, host: "127.0.0.1", pingInterval: 100 });
  url = `ws://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => {
  server.clients.forEach((c) => c.terminate());
  server.close();
});

const white = "a".repeat(32);
const black = "b".repeat(32);

class Client {
  socket: WebSocket;
  messages: ServerMessage[] = [];
  closeCode: number | undefined;
  silent = false;

  constructor(first: ClientMessage, address = url) {
    this.socket = new WebSocket(address);
    this.socket.on("open", () => this.send(first));
    this.socket.on("close", (code) => (this.closeCode = code));
    this.socket.on("message", (data) => {
      const message: ServerMessage = JSON.parse(data.toString());
      if (message.type !== "ping") this.messages.push(message);
      else if (!this.silent) this.send({ type: "pong" });
    });
  }

  send(message: unknown) {
    this.socket.send(JSON.stringify(message));
  }

  move(from: string, to: string) {
    const pos = (s: string) => ({ row: Number(s[1]) - 1, column: "abcdefgh".indexOf(s[0]) });
    this.send({ type: "move", from: pos(from), to: pos(to) });
  }

  async joined() {
    await until(() => this.messages.some((m) => m.type === "joined"));
    return this.messages.find((m) => m.type === "joined");
  }

  async state(check: (state: OnlineState) => boolean): Promise<OnlineState> {
    const last = () => this.messages.findLast((m) => m.type === "state")?.state;
    await until(() => last() && check(last()));
    return last();
  }

  async error() {
    await until(() => this.messages.some((m) => m.type === "error"));
    return this.messages.find((m) => m.type === "error").error;
  }
}

const until = async (check: () => boolean) => {
  const deadline = Date.now() + 3000;
  while (!check()) {
    assert.ok(Date.now() < deadline, "timed out");
    await new Promise((r) => setTimeout(r, 5));
  }
};

const startGame = async () => {
  const a = new Client({ type: "create", token: white, side: "white", seconds: 60 });
  const { gameId } = await a.joined();
  const b = new Client({ type: "join", token: black, gameId });
  assert.equal((await b.joined()).side, "black");
  await a.state((s) => s.started);
  return { a, b, gameId };
};

test("a game from start to checkmate", async () => {
  const { a, b } = await startGame();
  const moves = ["f2f3", "e7e5", "g2g4", "d8h4"];
  for (const [i, m] of moves.entries()) {
    (i % 2 ? b : a).move(m.slice(0, 2), m.slice(2));
    await Promise.all([a, b].map((c) => c.state((s) => s.game.history.length === i + 1)));
  }
  assert.equal((await a.state(() => true)).result, "checkmate");
  assert.equal((await b.state(() => true)).result, "checkmate");
});

test("moves are refused before the opponent joins, out of turn and when illegal", async () => {
  const a = new Client({ type: "create", token: white, side: "white", seconds: 60 });
  const { gameId } = await a.joined();
  a.move("e2", "e4");
  const b = new Client({ type: "join", token: black, gameId });
  await b.state((s) => s.started);
  b.move("e7", "e5");
  a.move("e2", "e5");
  a.move("d2", "d4");
  const { game } = await b.state((s) => s.game.history.length > 0);
  assert.equal(game.history.length, 1);
  assert.deepEqual(game.history[0].to, { row: 3, column: 3 });
});

test("a player who drops gets the same side and position back while the clock runs", async () => {
  const { a, b, gameId } = await startGame();
  a.move("e2", "e4");
  await b.state((s) => s.game.history.length === 1);
  b.socket.terminate();
  await a.state((s) => !s.opponentConnected);
  await new Promise((r) => setTimeout(r, 300));
  const again = new Client({ type: "join", token: black, gameId });
  assert.equal((await again.joined()).side, "black");
  const state = await again.state((s) => s.game.history.length === 1);
  assert.ok(state.timeLeft.black < 59.75 && state.timeLeft.white === 60);
  await a.state((s) => s.opponentConnected);
  again.move("e7", "e5");
  await a.state((s) => s.game.history.length === 2);
});

test("a silent connection is noticed", async () => {
  const { a, b } = await startGame();
  b.silent = true;
  await a.state((s) => !s.opponentConnected);
});

test("opening the game again replaces the old connection", async () => {
  const { a, b, gameId } = await startGame();
  const again = new Client({ type: "join", token: black, gameId });
  await again.joined();
  await until(() => b.closeCode === REPLACED);
  again.move("e7", "e5");
  a.move("e2", "e4");
  assert.equal((await a.state((s) => s.game.history.length === 1)).opponentConnected, true);
});

test("a third player, an unknown game and bad messages are refused", async () => {
  const { gameId } = await startGame();
  assert.equal(await new Client({ type: "join", token: "c".repeat(32), gameId }).error(), "full");
  assert.equal(await new Client({ type: "join", token: white, gameId: "nope" }).error(), "not-found");
  const bad: unknown[] = [
    null,
    { type: "create", token: white, side: "white", seconds: 7 },
    { type: "create", token: white, side: "white", seconds: 60, computer: "best" },
    { type: "create", token: "short", side: "white", seconds: 60 },
    { type: "move", from: { row: 1, column: 4 }, to: { row: 3, column: 4 } },
    { type: "move", from: { row: "constructor", column: 4 }, to: { row: 3, column: 9 } },
  ];
  for (const message of bad) assert.equal(await new Client(message as ClientMessage).error(), "bad-request");
});

test("running out of time ends the game", async () => {
  const states: OnlineState[] = [];
  const socket = {
    OPEN: 1,
    readyState: 1,
    send: (text: string) => {
      const message: ServerMessage = JSON.parse(text);
      if (message.type === "state") states.push(message.state);
    },
  } as unknown as WebSocket;
  const game = new OnlineGame(0.1);
  game.connect("white", white, socket);
  game.connect("black", black, socket);
  game.move("white", { row: 1, column: 4 }, { row: 3, column: 4 });
  await until(() => states.at(-1).result === "timeout");
  assert.equal(states.at(-1).timeLeft.black, 0);
  game.move("black", { row: 6, column: 4 }, { row: 4, column: 4 });
  assert.equal(states.at(-1).game.history.length, 1);
});

const skip = isComputerInstalled() ? false : "chess-ai is not installed";

test("the computer joins as white, moves and answers", { skip }, async (t) => {
  // the other server's short ping would take the computer for gone while it thinks
  const patient = await startServer({ port: 0, host: "127.0.0.1" });
  t.after(() => {
    patient.clients.forEach((c) => c.terminate());
    patient.close();
  });
  const address = `ws://127.0.0.1:${(patient.address() as AddressInfo).port}`;
  const a = new Client({ type: "create", token: black, side: "black", seconds: 60, computer: "easy" }, address);
  const { gameId } = await a.joined();
  const first = await a.state((s) => s.game.history.length === 1);
  assert.equal(first.computer, "easy");
  assert.equal(first.game.history[0].side, "white");
  a.move("a7", "a6");
  await a.state((s) => s.game.history.length === 3);
  // the computer's seat is taken, also for someone with the link
  assert.equal(await new Client({ type: "join", token: white, gameId }, address).error(), "full");
});
