import type { boardPositions, GameResult, IPieces, ISides, Position } from "./types.ts";

// the token is a secret the browser makes up and keeps, it's how a player gets their seat back
export type ClientMessage =
  | { type: "create"; token: string; side: ISides; seconds: number }
  // joins the free side, or returns to the own side when the token is already in the game
  | { type: "join"; token: string; gameId: string }
  | { type: "move"; from: boardPositions; to: boardPositions; promotion?: IPieces }
  | { type: "pong" };

export type OnlineState = {
  game: Position;
  // seconds left when the message was sent
  timeLeft: Record<ISides, number>;
  // both players have joined
  started: boolean;
  opponentConnected: boolean;
  result?: GameResult;
};

export type ServerError = "not-found" | "full" | "bad-request";

export type ServerMessage =
  | { type: "joined"; gameId: string; side: ISides }
  | { type: "state"; state: OnlineState }
  | { type: "error"; error: ServerError }
  | { type: "ping" };

// the server pings on this interval, a side that hears nothing for two of them is gone
export const PING_INTERVAL = 10_000;

// close code when the same player opens the game somewhere else
export const REPLACED = 4000;
