import { randomBytes } from "node:crypto";
import type { WebSocket } from "ws";
import { createGame, getGameResult, getTurn, otherSide, playMove } from "../../shared/game.ts";
import type { ServerMessage } from "../../shared/messages.ts";
import { type boardPositions, type GameResult, type IPieces, type ISides, type Level, Sides } from "../../shared/types.ts";

type Player = { token: string; socket?: WebSocket };

export const send = (socket: WebSocket | undefined, message: ServerMessage) => {
  if (socket?.readyState === socket?.OPEN) socket?.send(JSON.stringify(message));
};

// one game between two browsers, the server's board and clocks are the ones that count
export class OnlineGame {
  readonly id = randomBytes(6).toString("base64url");
  // when the last player disconnected, undefined while someone is here
  emptySince: number | undefined;

  private game = createGame();
  private players: Partial<Record<ISides, Player>> = {};
  private timeLeft: Record<ISides, number>;
  private turnStarted: number | undefined;
  private timeout: NodeJS.Timeout | undefined;
  private result: GameResult | undefined;

  private computer: Level | undefined;

  constructor(seconds: number, computer?: Level) {
    this.computer = computer;
    this.timeLeft = { white: seconds, black: seconds };
  }

  // the player's old side if the token is known, otherwise a free one
  findSide(token: string): ISides | undefined {
    const sides = Object.values(Sides);
    return sides.find((s) => this.players[s]?.token === token) ?? sides.find((s) => !this.players[s]);
  }

  // keeps the side for the player with the token, so nobody else can take it
  reserve(side: ISides, token: string) {
    this.players[side] = { token };
  }

  // returns the connection this one replaces, if the player was still connected
  connect(side: ISides, token: string, socket: WebSocket): WebSocket | undefined {
    const replaced = this.players[side]?.socket;
    this.players[side] = { token, socket };
    this.emptySince = undefined;
    send(socket, { type: "joined", gameId: this.id, side });
    this.sendState();
    return replaced;
  }

  disconnect(side: ISides, socket: WebSocket) {
    const player = this.players[side];
    // a replaced connection closes after the new one is already in use
    if (player.socket !== socket) return;
    player.socket = undefined;
    if (!this.players[otherSide(side)]?.socket) this.emptySince = Date.now();
    this.sendState();
  }

  move(side: ISides, from: boardPositions, to: boardPositions, promotion?: IPieces) {
    const timeLeft = this.currentTimeLeft();
    if (this.isPlayable() && side === getTurn(this.game) && playMove(this.game, from, to, promotion)) {
      this.timeLeft = timeLeft;
      this.turnStarted = performance.now();
      this.result = getGameResult(this.game);
      this.startClock();
    }
    // also after a refused move, so the player's board goes back to the right position
    this.sendState();
  }

  close() {
    clearTimeout(this.timeout);
  }

  private isPlayable() {
    return this.players.white && this.players.black && !this.result;
  }

  // clocks start after white's first move
  private startClock() {
    clearTimeout(this.timeout);
    if (this.result) {
      this.turnStarted = undefined;
      return;
    }
    const turn = getTurn(this.game);
    this.timeout = setTimeout(() => {
      this.timeLeft[turn] = 0;
      this.turnStarted = undefined;
      this.result = "timeout";
      this.sendState();
    }, this.timeLeft[turn] * 1000);
  }

  private currentTimeLeft(): Record<ISides, number> {
    const timeLeft = { ...this.timeLeft };
    if (this.turnStarted !== undefined) {
      const turn = getTurn(this.game);
      timeLeft[turn] = Math.max(0, timeLeft[turn] - (performance.now() - this.turnStarted) / 1000);
    }
    return timeLeft;
  }

  private sendState() {
    const timeLeft = this.currentTimeLeft();
    for (const side of Object.values(Sides)) {
      send(this.players[side]?.socket, {
        type: "state",
        state: {
          game: { board: this.game.board, history: this.game.history },
          timeLeft,
          started: Boolean(this.players.white && this.players.black),
          opponentConnected: Boolean(this.players[otherSide(side)]?.socket),
          computer: this.computer,
          result: this.result,
        },
      });
    }
  }
}
