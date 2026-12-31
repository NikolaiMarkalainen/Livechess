import { drawCaptures } from "./draw";
import { endGame, getGameResult, isGameOver } from "./gameover";
import { choosePromotion } from "./promotion";
import { countDown, stopTimer } from "./timer";
import {
  type IPieces,
  type ISides,
  type boardPositions,
  Move,
  Pieces,
  Sides,
  type Captures,
  type BoardState,
  DOMPiece,
} from "./types";

export const history: Move[] = [];
export const captures: Captures[] = [
  {
    side: Sides.White,
    pieces: [],
  },
  {
    side: Sides.Black,
    pieces: [],
  },
];

const removePieces = (elem: HTMLElement) => {
  elem.classList.remove("wp", "wn", "wb", "wr", "wq", "wk", "bp", "bn", "bb", "br", "bq", "bk");
  if (elem.dataset.side && elem.dataset.piece) {
    delete elem.dataset.piece;
    delete elem.dataset.side;
  }
};

// clear out data from target and add new from start
const pushDataToSquare = (start: DOMPiece, end: DOMPiece, piece: IPieces) => {
  let knight;
  if (piece === Pieces.Knight) {
    knight = "n";
  }
  const startDOM = document.querySelector<HTMLDivElement>(
    `div[data-row="${start.pos.row}"][data-column="${start.pos.column}"]`
  );
  const endDOM = document.querySelector<HTMLDivElement>(
    `div[data-row="${end.pos.row}"][data-column="${end.pos.column}"]`
  );
  if (startDOM && endDOM) {
    removePieces(endDOM);
    endDOM.dataset.piece = piece;
    endDOM.dataset.side = start.side;
    endDOM.classList.add(`${start.side[0]}${knight ?? piece[0]}`);
    removePieces(startDOM);
    clearSelected(startDOM);
  }
};

const clearSelected = (start: HTMLElement) => {
  delete start.dataset.selected;
};

const showLastMove = (start: DOMPiece, end: DOMPiece) => {
  document.querySelectorAll(".last-move").forEach((s) => s.classList.remove("last-move"));
  [start, end].forEach(({ pos }) => {
    document.querySelector(`div[data-row="${pos.row}"][data-column="${pos.column}"]`)?.classList.add("last-move");
  });
};

const addCapture = (side: ISides, piece: IPieces) => {
  captures.find((c) => c.side === side)?.pieces.push({ piece, drawn: false });
  drawCaptures(captures);
};

const pushNewMove = (
  start: DOMPiece,
  end: DOMPiece,
  capture: boolean,
  boardState: BoardState[][],
  promotion?: IPieces
) => {
  const move = new Move();
  // castling, the king has been moved already so move the rook next to it
  if (start.piece === Pieces.King && Math.abs(end.pos.column - start.pos.column) === 2) {
    const kingside = end.pos.column === 6;
    const row = start.pos.row;
    const rook: DOMPiece = { pos: { row, column: kingside ? 7 : 0 }, piece: Pieces.Rook, side: start.side };
    const rookEnd: DOMPiece = { pos: { row, column: kingside ? 5 : 3 }, piece: undefined, side: undefined };
    pushDataToSquare(rook, rookEnd, Pieces.Rook);
    boardState[row][rookEnd.pos.column] = { piece: Pieces.Rook, side: start.side };
    boardState[row][rook.pos.column] = undefined;
  }

  if (start.piece === Pieces.Pawn && !capture && start.pos.column !== end.pos.column) {
    const enPassantSqr = start.side === Sides.White ? 4 : 3;
    // delete pawn and from our state the square data
    const delPawn = document.querySelector<HTMLDivElement>(
      `div[data-row="${enPassantSqr}"][data-column="${end.pos.column}"]`
    );
    boardState[enPassantSqr][end.pos.column] = undefined;
    removePieces(delPawn);
    move.captured = Pieces.Pawn;
    addCapture(start.side, Pieces.Pawn);
  }

  // populate move object with data which piece moved where ect.
  move.from = { row: start.pos.row, column: start.pos.column };
  move.to = { row: end.pos.row, column: end.pos.column };
  move.piece = start.piece;
  move.side = start.side;
  move.promotion = promotion;
  if (capture) {
    move.captured = end.piece;
    addCapture(start.side, end.piece);
  }
  history.push(move);
  showLastMove(start, end);

  // empty our array from old data and new data to end square
  boardState[end.pos.row][end.pos.column] = {
    piece: promotion ?? start.piece,
    side: start.side,
  };
  boardState[start.pos.row][start.pos.column] = undefined;

  const opponent = start.side === Sides.White ? Sides.Black : Sides.White;
  const result = getGameResult(opponent, boardState);
  if (result) {
    stopTimer();
    endGame(result, opponent);
  } else {
    countDown(opponent, () => endGame("timeout", opponent));
  }
};

export const assignMove = (start: DOMPiece, end: DOMPiece, boardState: BoardState[][], promotion?: IPieces) => {
  const setNewSquare = (capture: boolean) => {
    pushDataToSquare(start, end, promotion ?? start.piece);
    pushNewMove(start, end, capture, boardState, promotion);
  };

  if (end.piece !== undefined) {
    if (end.side !== start.side) {
      setNewSquare(true);
    }
  } else {
    setNewSquare(false);
  }
};

export const movePieceAction = (
  start: DOMPiece,
  end: DOMPiece,
  validMoves: boardPositions[],
  boardState: BoardState[][]
) => {
  if (isGameOver()) return;
  let turnToMove = Sides.White;
  if (history.length % 2 !== 0) {
    turnToMove = Sides.Black;
  } else {
    turnToMove = Sides.White;
  }
  if (start.side !== turnToMove) {
    return;
  }
  validMoves.forEach((move) => {
    if (end.pos.row === move.row && end.pos.column === move.column) {
      if (start.piece === Pieces.Pawn && (end.pos.row === 0 || end.pos.row === 7)) {
        // the board reuses start and end for the next selection so keep copies while choosing
        const from = { ...start };
        const to = { ...end };
        choosePromotion(start.side, (piece) => assignMove(from, to, boardState, piece));
        return;
      }
      assignMove(start, end, boardState);
    }
  });
  return;
};
