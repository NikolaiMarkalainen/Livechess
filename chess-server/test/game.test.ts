import assert from "node:assert/strict";
import { test } from "node:test";
import { createGame, getGameResult, getMoves, getTurn, isPromotion, playMove } from "../../shared/game.ts";
import { type BoardState, type Game, type IPieces, Move, promotionPieces } from "../../shared/types.ts";

const names: Record<string, IPieces> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

const fromFen = (fen: string): Game => {
  const [rows, turn] = fen.split(" ");
  const board: BoardState[][] = Array.from({ length: 8 }, () => Array(8).fill(undefined));
  rows.split("/").forEach((line, i) => {
    let column = 0;
    for (const char of line) {
      if (/\d/.test(char)) column += Number(char);
      else {
        const piece = names[char.toLowerCase()];
        board[7 - i][column++] = { piece, side: char === char.toLowerCase() ? "black" : "white" };
      }
    }
  });
  // the turn comes from the history length, so black to move needs one earlier move
  const earlier = new Move();
  earlier.from = { row: 3, column: 3 };
  earlier.to = { row: 3, column: 4 };
  return { board, history: turn === "b" ? [earlier] : [] };
};

// counts every possible game of the given length, the right totals are well known
const countGames = (game: Game, depth: number): number => {
  if (depth === 0) return 1;
  let count = 0;
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 8; column++) {
      const from = { row, column };
      for (const to of getMoves(game, from)) {
        for (const promotion of isPromotion(game, from, to) ? promotionPieces : [undefined]) {
          const next: Game = { board: game.board.map((r) => [...r]), history: [...game.history] };
          assert.ok(playMove(next, from, to, promotion));
          count += countGames(next, depth - 1);
        }
      }
    }
  }
  return count;
};

const play = (moves: string): Game => {
  const game = createGame();
  const pos = (s: string) => ({ row: Number(s[1]) - 1, column: "abcdefgh".indexOf(s[0]) });
  for (const m of moves.split(" ")) assert.ok(playMove(game, pos(m.slice(0, 2)), pos(m.slice(2, 4))), m);
  return game;
};

test("move counts match the known totals", () => {
  const positions: [string, number, number][] = [
    ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w", 3, 8902],
    ["r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w", 3, 97862],
    ["8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w", 4, 43238],
    ["n1n5/PPPk4/8/8/8/8/4Kppp/5N1N b", 3, 9483],
  ];
  for (const [fen, depth, total] of positions) assert.equal(countGames(fromFen(fen), depth), total, fen);
});

test("checkmate and stalemate", () => {
  const mate = play("f2f3 e7e5 g2g4 d8h4");
  assert.equal(getGameResult(mate), "checkmate");
  assert.equal(getTurn(mate), "white");
  const stalemate = "e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 c7d7 e8f7 d7b7 d8d3 b7b8 d3h7 b8c8 f7g6 c8e6";
  assert.equal(getGameResult(play(stalemate)), "stalemate");
});

test("illegal moves and missing promotion are refused", () => {
  const game = createGame();
  assert.equal(playMove(game, { row: 1, column: 4 }, { row: 4, column: 4 }), false);
  assert.equal(playMove(game, { row: 6, column: 4 }, { row: 5, column: 4 }), false);
  assert.equal(game.history.length, 0);
  const promoting = fromFen("8/P6k/8/8/8/8/8/K7 w");
  const move = [{ row: 6, column: 0 }, { row: 7, column: 0 }] as const;
  assert.equal(playMove(promoting, ...move), false);
  assert.equal(playMove(promoting, ...move, "king"), false);
  assert.equal(playMove(promoting, ...move, "knight"), true);
  assert.equal(promoting.board[7][0].piece, "knight");
});
