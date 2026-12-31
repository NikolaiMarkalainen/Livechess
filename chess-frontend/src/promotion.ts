import { Pieces, type IPieces, type ISides } from "./types";

const promotionPieces: IPieces[] = [Pieces.Queen, Pieces.Rook, Pieces.Bishop, Pieces.Knight];

// closing the dialog without choosing (Escape) cancels the move
export const choosePromotion = (side: ISides, onChoose: (piece: IPieces) => void) => {
  const dialog = document.createElement("dialog");
  dialog.className = "game-dialog promotion";
  promotionPieces.forEach((piece) => {
    const button = document.createElement("button");
    const img = document.createElement("img");
    img.src = `/pieces/${piece}-${side}.png`;
    img.alt = piece;
    button.appendChild(img);
    button.addEventListener("click", () => {
      dialog.close();
      onChoose(piece);
    });
    dialog.appendChild(button);
  });
  dialog.addEventListener("close", () => dialog.remove());
  document.body.appendChild(dialog);
  dialog.showModal();
};
