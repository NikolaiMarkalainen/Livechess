import { isInCheck, showValidMoves } from "./simulate";
import { Sides, type BoardState, type ISides } from "./types";

export type GameResult = "checkmate" | "stalemate" | "timeout";

let gameOver = false;

export const isGameOver = () => gameOver;

// side is the player whose turn it is
export const getGameResult = (side: ISides, boardState: BoardState[][]): GameResult | undefined => {
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 8; column++) {
      const square = boardState[row][column];
      if (square?.side !== side) continue;
      const moves = showValidMoves({ pos: { row, column }, piece: square.piece, side }, boardState);
      if (moves.length > 0) return undefined;
    }
  }
  return isInCheck(side, boardState) ? "checkmate" : "stalemate";
};

// side is the player who got mated, stalemated or ran out of time
export const endGame = (result: GameResult, side: ISides) => {
  gameOver = true;
  // a promotion choice can still be open when the time runs out
  document.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach((d) => d.close());

  const winner = side === Sides.White ? "Black" : "White";
  const messages: Record<GameResult, string> = {
    checkmate: `Checkmate, ${winner} wins`,
    stalemate: "Stalemate, it's a draw",
    timeout: `Out of time, ${winner} wins`,
  };

  const dialog = document.createElement("dialog");
  dialog.className = "game-dialog";
  const title = document.createElement("h1");
  title.textContent = messages[result];
  const newGame = document.createElement("button");
  newGame.textContent = "New game";
  newGame.addEventListener("click", () => window.location.reload());
  dialog.append(title, newGame);
  document.body.appendChild(dialog);
  dialog.showModal();
};
