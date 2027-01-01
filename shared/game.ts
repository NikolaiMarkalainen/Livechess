import { canStillCastle, isInCheck, showValidMoves } from "./simulate.ts";
import {
  type boardPositions,
  type BoardState,
  type Game,
  type GameResult,
  type IPieces,
  type ISides,
  Move,
  Pieces,
  type Position,
  promotionPieces,
  Sides,
} from "./types.ts";

const getInitialBoardMap = (): BoardState[][] => {
  const initialBoardState: BoardState[][] = Array.from({ length: 8 }, () => Array(8).fill(undefined));

  const pieces: IPieces[] = [
    Pieces.Rook,
    Pieces.Knight,
    Pieces.Bishop,
    Pieces.Queen,
    Pieces.King,
    Pieces.Bishop,
    Pieces.Knight,
    Pieces.Rook,
  ];

  for (let i = 0; i < 8; i++) {
    initialBoardState[7][i] = { piece: pieces[i], side: Sides.Black };
    initialBoardState[6][i] = { piece: Pieces.Pawn, side: Sides.Black };
    initialBoardState[0][i] = { piece: pieces[i], side: Sides.White };
    initialBoardState[1][i] = { piece: Pieces.Pawn, side: Sides.White };
  }
  return initialBoardState;
};

export const createGame = (): Game => {
  const position: Position = { board: getInitialBoardMap(), history: [] };
  return { ...position, positions: [getPositionKey(position)] };
};

export const otherSide = (side: ISides): ISides => (side === Sides.White ? Sides.Black : Sides.White);

export const getTurn = (game: Position): ISides => (game.history.length % 2 === 0 ? Sides.White : Sides.Black);

// empty when the square has no piece of the side whose turn it is
export const getMoves = (game: Position, pos: boardPositions): boardPositions[] => {
  const square = game.board[pos.row][pos.column];
  if (!square?.piece || square.side !== getTurn(game)) return [];
  return showValidMoves({ pos, piece: square.piece, side: square.side }, game.board, game.history);
};

export const isPromotion = (game: Position, from: boardPositions, to: boardPositions): boolean =>
  game.board[from.row][from.column]?.piece === Pieces.Pawn && (to.row === 0 || to.row === 7);

// same text for the same position: pieces, turn, castling rights and possible en passant
const getPositionKey = (game: Position): string => {
  const { board, history } = game;
  const pieces = board.map((row) => row.map((s) => (s?.piece ? s.side[0] + s.piece.slice(0, 2) : "-")).join("")).join("/");
  const castling = Object.values(Sides).flatMap((side) => [0, 7].map((c) => Number(canStillCastle(side, c, history))));

  const last = history[history.length - 1];
  let enPassant = false;
  if (last?.piece === Pieces.Pawn && Math.abs(last.from.row - last.to.row) === 2) {
    const { row, column } = last.to;
    enPassant = [column - 1, column + 1].some(
      (c) =>
        board[row][c]?.piece === Pieces.Pawn && getMoves(game, { row, column: c }).some((m) => m.column === column)
    );
  }
  return [pieces, getTurn(game), castling.join(""), enPassant ? last.to.column : "-"].join(" ");
};

// plays the move if it is legal, returns false and leaves the game as it was if not
export const playMove = (game: Game, from: boardPositions, to: boardPositions, promotion?: IPieces): boolean => {
  const { board, history } = game;
  if (!getMoves(game, from).some((m) => m.row === to.row && m.column === to.column)) return false;
  const promotes = isPromotion(game, from, to);
  if (promotes && !promotionPieces.includes(promotion)) return false;

  const { piece, side } = board[from.row][from.column];
  const move = new Move();
  move.from = { row: from.row, column: from.column };
  move.to = { row: to.row, column: to.column };
  move.piece = piece;
  move.side = side;
  move.captured = board[to.row][to.column]?.piece;
  if (promotes) move.promotion = promotion;

  // castling, move the rook next to the king
  if (piece === Pieces.King && Math.abs(to.column - from.column) === 2) {
    const kingside = to.column === 6;
    board[from.row][kingside ? 5 : 3] = { piece: Pieces.Rook, side };
    board[from.row][kingside ? 7 : 0] = undefined;
  }

  // en passant, the captured pawn is beside the moving one
  if (piece === Pieces.Pawn && !move.captured && from.column !== to.column) {
    board[from.row][to.column] = undefined;
    move.captured = Pieces.Pawn;
  }

  board[to.row][to.column] = { piece: move.promotion ?? piece, side };
  board[from.row][from.column] = undefined;
  history.push(move);
  if (piece === Pieces.Pawn || move.captured) game.positions = [];
  game.positions.push(getPositionKey(game));
  return true;
};

// neither side has the pieces to ever checkmate
const isMaterialDraw = (board: BoardState[][]): boolean => {
  const pieces: IPieces[] = [];
  const bishopColors = new Set<number>();
  board.forEach((row, r) =>
    row.forEach((square, c) => {
      if (!square?.piece || square.piece === Pieces.King) return;
      pieces.push(square.piece);
      if (square.piece === Pieces.Bishop) bishopColors.add((r + c) % 2);
    })
  );
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && pieces[0] === Pieces.Knight) return true;
  return pieces.every((p) => p === Pieces.Bishop) && bishopColors.size === 1;
};

// result for the player whose turn it is
export const getGameResult = (game: Game): GameResult | undefined => {
  const squares = Array.from({ length: 64 }, (_, i) => ({ row: Math.floor(i / 8), column: i % 8 }));
  if (!squares.some((pos) => getMoves(game, pos).length > 0)) {
    return isInCheck(getTurn(game), game.board) ? "checkmate" : "stalemate";
  }
  if (isMaterialDraw(game.board)) return "material";
  const { positions } = game;
  if (positions.filter((p) => p === positions[positions.length - 1]).length >= 3) return "repetition";
  // fifty moves each, and the position they started from
  if (positions.length > 100) return "fifty-moves";
  return undefined;
};
