export type IPieces = "knight" | "bishop" | "rook" | "queen" | "king" | "pawn";

export type ISides = "white" | "black";

export type IPieceClasses = "p" | "n" | "b" | "r" | "q" | "k";

export const Pieces: Record<string, IPieces> = {
  Knight: "knight",
  Bishop: "bishop",
  Rook: "rook",
  Queen: "queen",
  King: "king",
  Pawn: "pawn",
};

export const Classes: Record<string, IPieceClasses> = {
  Pawn: "p",
  Knight: "n",
  Bishop: "b",
  Rook: "r",
  Queen: "q",
  King: "k",
};

export type IDrawPieces = {
  piece: IPieces;
  class: IPieceClasses;
};

export const Sides: Record<string, ISides> = {
  White: "white",
  Black: "black",
};

export class DOMPiece {
  pos: boardPositions;
  piece: IPieces;
  side: ISides;
}

export type boardPositions = {
  row: number;
  column: number;
};

export const boardValues = ["A", "B", "C", "D", "E", "F", "G", "H"];

export class Move {
  from: boardPositions;
  to: boardPositions;
  piece: IPieces;
  captured?: IPieces;
  promotion?: IPieces;
  side: ISides;
}

export type BoardState = {
  piece?: IPieces;
  side?: ISides;
};

export type Position = {
  board: BoardState[][];
  history: Move[];
};

export type Game = Position & {
  // every position since the last capture or pawn move, earlier ones can't come back
  positions: string[];
};

export type GameResult = "checkmate" | "stalemate" | "timeout" | "repetition" | "fifty-moves" | "material";

export const promotionPieces: IPieces[] = [Pieces.Queen, Pieces.Rook, Pieces.Bishop, Pieces.Knight];

export type Level = "easy" | "medium" | "hard";

export const levels: Level[] = ["easy", "medium", "hard"];

export const timeOptions = [1, 3, 5, 10, 30];
