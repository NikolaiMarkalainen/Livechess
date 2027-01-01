import { boardValues, Classes, type ISides, type Position, Sides } from "../../shared/types";

const pieceClasses = Object.values(Sides).flatMap((side) => Object.values(Classes).map((c) => `${side[0]}${c}`));

export const drawChessBoard = (side: ISides) => {
  const boardGrid = document.querySelector<HTMLDivElement>(".board-grid")!;
  const boardNumbers = document.querySelector<HTMLDivElement>(".board-numbers")!;
  const boardText = document.querySelector<HTMLDivElement>(".board-text")!;

  // black sees the board turned around, so both rows and columns are reversed
  const order = [0, 1, 2, 3, 4, 5, 6, 7];
  if (side === Sides.Black) order.reverse();

  for (const row of order) {
    const numberBox = document.createElement("span");
    numberBox.textContent = `${8 - row}`;
    boardNumbers.appendChild(numberBox);
    for (const column of order) {
      const square = document.createElement("div");
      square.dataset.row = `${7 - row}`;
      square.dataset.column = `${column}`;
      square.draggable = true;
      square.className = (row + column) % 2 === 0 ? "board-primary" : "board-secondary";
      boardGrid.appendChild(square);
    }
  }
  for (const column of order) {
    const letterBox = document.createElement("span");
    letterBox.textContent = boardValues[column];
    boardText.appendChild(letterBox);
  }
};

// draws the pieces, last move and captures from the game state
export const drawGame = ({ board, history }: Position) => {
  const lastMove = history[history.length - 1];
  document.querySelectorAll<HTMLElement>(".board-grid > div").forEach((square) => {
    const row = Number(square.dataset.row);
    const column = Number(square.dataset.column);
    const state = board[row][column];

    square.classList.remove(...pieceClasses);
    delete square.dataset.piece;
    delete square.dataset.side;
    if (state?.piece) {
      const pieceClass = state.piece === "knight" ? "n" : state.piece[0];
      square.classList.add(`${state.side[0]}${pieceClass}`);
      square.dataset.piece = state.piece;
      square.dataset.side = state.side;
    }

    const isLastMove = [lastMove?.from, lastMove?.to].some((pos) => pos?.row === row && pos?.column === column);
    square.classList.toggle("last-move", isLastMove);
  });

  Object.values(Sides).forEach((side) => {
    const opponentSide = side === Sides.White ? Sides.Black : Sides.White;
    const images = history
      .filter((move) => move.side === side && move.captured)
      .map((move) => {
        const element = document.createElement("img");
        element.src = `/pieces/${move.captured}-${opponentSide}.png`;
        element.alt = move.captured;
        return element;
      });
    document.querySelector(`[data-cside=${side}] #pieces`)?.replaceChildren(...images);
  });
};
