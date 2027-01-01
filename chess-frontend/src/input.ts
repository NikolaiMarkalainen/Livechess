import { getMoves, getTurn, isPromotion } from "../../shared/game";
import { type boardPositions, type IPieces, Pieces, type Position, Sides } from "../../shared/types";
import { choosePromotion } from "./promotion";

type InputOptions = {
  getGame: () => Position;
  // false while it's not this player's turn, the game is over or the connection is lost
  canMove: () => boolean;
  onMove: (from: boardPositions, to: boardPositions, promotion?: IPieces) => void;
};

const pieceImages: Record<string, HTMLImageElement> = {};

const preloadPieces = () => {
  Object.values(Sides).forEach((side) => {
    Object.values(Pieces).forEach((piece) => {
      const key = `${piece}-${side}`;
      const img = new Image();
      img.src = `/pieces/${key}.png`;
      pieceImages[key] = img;
    });
  });
};

let selected: { pos: boardPositions; moves: boardPositions[] } | undefined;

const getPosition = (square: HTMLElement): boardPositions => ({
  row: Number(square.dataset.row),
  column: Number(square.dataset.column),
});

export const clearSelection = () => {
  selected = undefined;
  document.querySelectorAll<HTMLElement>("[data-selected]").forEach((s) => delete s.dataset.selected);
  document.querySelectorAll(".highlight").forEach((s) => s.classList.remove("highlight"));
};

// moving pieces by dragging, or by clicking the piece and then the target
export const setupInput = ({ getGame, canMove, onMove }: InputOptions) => {
  preloadPieces();
  const board = document.querySelector<HTMLDivElement>(".board-grid")!;

  const getSquare = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>(".board-grid > div");

  const select = (square: HTMLElement): boolean => {
    clearSelection();
    if (!canMove() || square.dataset.side !== getTurn(getGame())) return false;
    const pos = getPosition(square);
    selected = { pos, moves: getMoves(getGame(), pos) };
    square.dataset.selected = "true";
    selected.moves.forEach((m) => {
      board.querySelector(`div[data-row="${m.row}"][data-column="${m.column}"]`)?.classList.add("highlight");
    });
    return true;
  };

  const moveTo = (square: HTMLElement) => {
    if (!selected || !canMove()) return;
    const from = selected.pos;
    const to = getPosition(square);
    if (!selected.moves.some((m) => m.row === to.row && m.column === to.column)) return;
    if (isPromotion(getGame(), from, to)) {
      choosePromotion(getTurn(getGame()), (piece) => onMove(from, to, piece));
    } else {
      onMove(from, to);
    }
  };

  board.addEventListener("dragstart", (e: DragEvent) => {
    const square = getSquare(e);
    if (!square || !select(square)) {
      e.preventDefault();
      return;
    }
    e.dataTransfer?.setDragImage(pieceImages[`${square.dataset.piece}-${square.dataset.side}`], 32, 32);
    square.classList.add("dragging");
  });

  board.addEventListener("dragend", (e: DragEvent) => {
    getSquare(e)?.classList.remove("dragging");
    clearSelection();
  });

  board.addEventListener("dragover", (e: DragEvent) => e.preventDefault());

  board.addEventListener("drop", (e: DragEvent) => {
    e.preventDefault();
    const square = getSquare(e);
    if (square) moveTo(square);
  });

  board.addEventListener("click", (e) => {
    const square = getSquare(e);
    if (!square) return;
    const isOwnPiece = square.dataset.side === getTurn(getGame());
    if (!selected || (isOwnPiece && !square.dataset.selected)) {
      select(square);
      return;
    }
    moveTo(square);
    clearSelection();
  });
};
