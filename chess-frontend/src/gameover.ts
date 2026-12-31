import { type GameResult, type ISides, Sides } from "../../shared/types";

// side is the player who got mated, stalemated or ran out of time
export const showGameOver = (result: GameResult, side: ISides) => {
  if (document.querySelector(".game-over")) return;
  // a promotion choice can still be open when the time runs out
  document.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach((d) => d.close());

  const winner = side === Sides.White ? "Black" : "White";
  const messages: Record<GameResult, string> = {
    checkmate: `Checkmate, ${winner} wins`,
    stalemate: "Stalemate, it's a draw",
    timeout: `Out of time, ${winner} wins`,
  };

  const dialog = document.createElement("dialog");
  dialog.className = "game-dialog game-over";
  const title = document.createElement("h1");
  title.textContent = messages[result];
  const newGame = document.createElement("button");
  newGame.textContent = "New game";
  newGame.addEventListener("click", () => window.location.assign(window.location.pathname));
  dialog.append(title, newGame);
  document.body.appendChild(dialog);
  dialog.showModal();
};
