import { isInCheck, showValidMoves } from "./simulate.ts";
import {
  type boardPositions,
  type BoardState,
  type Game,
  type GameResult,
  type IPieces,
  type ISides,
  Move,
  Pieces,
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

export const createGame = (): Game => ({ board: getInitialBoardMap(), history: [] });

export const otherSide = (side: ISides): ISides => (side === Sides.White ? Sides.Black : Sides.White);

export const getTurn = (game: Game): ISides => (game.history.length % 2 === 0 ? Sides.White : Sides.Black);

// empty when the square has no piece of the side whose turn it is
export const getMoves = (game: Game, pos: boardPositions): boardPositions[] => {
  const square = game.board[pos.row][pos.column];
  if (!square?.piece || square.side !== getTurn(game)) return [];
  return showValidMoves({ pos, piece: square.piece, side: square.side }, game.board, game.history);
};

export const isPromotion = (game: Game, from: boardPositions, to: boardPositions): boolean =>
  game.board[from.row][from.column]?.piece === Pieces.Pawn && (to.row === 0 || to.row === 7);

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
  return true;
};

// result for the player whose turn it is
export const getGameResult = (game: Game): GameResult | undefined => {
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 8; column++) {
      if (getMoves(game, { row, column }).length > 0) return undefined;
    }
  }
  return isInCheck(getTurn(game), game.board) ? "checkmate" : "stalemate";
};
