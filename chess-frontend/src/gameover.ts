import { type GameResult, type ISides, Sides } from "../../shared/types";

// ends the game on screen, the only way on is a new one
export const showEndDialog = (text: string) => {
  if (document.querySelector(".game-over")) return;
  // a promotion choice can still be open when the time runs out
  document.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach((d) => d.close());

  const dialog = document.createElement("dialog");
  dialog.className = "game-dialog game-over";
  const title = document.createElement("h1");
  title.textContent = text;
  const newGame = document.createElement("button");
  newGame.textContent = "New game";
  newGame.addEventListener("click", () => window.location.assign(window.location.pathname));
  dialog.append(title, newGame);
  document.body.appendChild(dialog);
  dialog.showModal();
};

// side is the player who got mated, stalemated or ran out of time
export const showGameOver = (result: GameResult, side: ISides) => {
  const winner = side === Sides.White ? "Black" : "White";
  const messages: Record<GameResult, string> = {
    checkmate: `Checkmate, ${winner} wins`,
    stalemate: "Stalemate, it's a draw",
    repetition: "Draw, same position three times",
    "fifty-moves": "Draw, fifty moves without a capture or pawn move",
    material: "Draw, not enough pieces to checkmate",
    timeout: `Out of time, ${winner} wins`,
  };
  showEndDialog(messages[result]);
};
