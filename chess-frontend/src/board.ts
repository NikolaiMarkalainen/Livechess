import "./style.css";
import { Pieces, type boardPositions, type BoardState, type IPieces, Sides, type ISides, DOMPiece } from "./types";
import { drawChessBoard, drawChessPieces, getInitialBoardMap } from "./draw";
import { movePieceAction, history } from "./movement";
import { formatTime, setActiveTimer, setTimers } from "./timer";
import { showValidMoves } from "./simulate";

const board = document.querySelector<HTMLDivElement>("#board")!;
let validMoves: boardPositions[];
const boardState: BoardState[][] = getInitialBoardMap();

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

const movePiece = () => {
  const board = document.querySelector<HTMLDivElement>(".board-grid")!;
  let draggable: HTMLDivElement;
  const selectedPiece = new DOMPiece();
  const targetSquare = new DOMPiece();
  let selectedSquare: HTMLElement | undefined;

  board.addEventListener("dragstart", (e: DragEvent) => {
    const target = e.target as HTMLElement;
    const turn = history.length % 2 !== 0 ? Sides.Black : Sides.White;
    if (!target.dataset?.piece || target.dataset.side !== turn) {
      e.preventDefault();
      return;
    }
    // easier and lighter to read instead of HTMLElement
    selectedPiece.pos = { row: Number(target.dataset.row), column: Number(target.dataset.column) };
    selectedPiece.piece = target.dataset.piece as IPieces;
    selectedPiece.side = target.dataset.side as ISides;
    const img = pieceImages[`${target.dataset.piece}-${target.dataset.side}`];
    e.dataTransfer?.setDragImage(img, 32, 32);
    validMoves = showValidMoves(selectedPiece, boardState);
    validMoves.forEach((m) => {
      const square = document.querySelector<HTMLDivElement>(`div[data-row="${m.row}"][data-column="${m.column}"]`);
      square?.classList.add("highlight");
    });
    if (!target) return;
    if (target instanceof HTMLDivElement) {
      draggable = target;
      target.classList.add("dragging");
    }
  });

  board.addEventListener("dragend", (e: DragEvent) => {
    e.preventDefault();
    const ele = e.target as HTMLElement;
    ele.classList.remove("dragging");
    const highlights = document.querySelectorAll<HTMLDivElement>(`div.highlight`);
    highlights.forEach((h) => {
      h.classList.remove("highlight");
    });
  });

  board.addEventListener("dragover", (e: DragEvent) => {
    e.preventDefault();
  });

  board.addEventListener("drop", (e: DragEvent) => {
    e.preventDefault();
    const target = e.target as HTMLElement;
    if (!target) return;
    targetSquare.pos = { row: Number(target.dataset.row), column: Number(target.dataset.column) };
    targetSquare.piece = target.dataset.piece as IPieces;
    targetSquare.side = target.dataset.side as ISides;
    dragElement(draggable, selectedPiece, targetSquare, validMoves);
  });

  board.addEventListener("click", (e) => {
    const side = history.length % 2 !== 0 ? Sides.Black : Sides.White;
    let square = e.target as HTMLElement | null;
    if (!square) return;

    if (!selectedSquare) {
      if (square.dataset.piece && square.dataset.side === side) {
        selectedSquare = square;
        selectedSquare.dataset.selected = "true";
        selectedPiece.pos = {
          row: Number(selectedSquare.dataset.row),
          column: Number(selectedSquare.dataset.column),
        };
        selectedPiece.piece = selectedSquare.dataset.piece as IPieces;
        selectedPiece.side = selectedSquare.dataset.side as ISides;
        validMoves = showValidMoves(selectedPiece, boardState);
        validMoves.forEach((m) => {
          const square = document.querySelector<HTMLDivElement>(`div[data-row="${m.row}"][data-column="${m.column}"]`);
          square?.classList.add("highlight");
        });
      }
    } else {
      targetSquare.pos = {
        row: Number(square.dataset.row),
        column: Number(square.dataset.column),
      };
      targetSquare.piece = square.dataset.piece as IPieces;
      targetSquare.side = square.dataset.side as ISides;
      movePieceAction(selectedPiece, targetSquare, validMoves, boardState);
      delete selectedSquare.dataset.selected;
      selectedSquare = undefined;
      const highlights = document.querySelectorAll<HTMLDivElement>(`div.highlight`);
      highlights.forEach((h) => {
        h.classList.remove("highlight");
      });
    }
    selectedSquare?.classList.remove("selected");
  });
};

const dragElement = (
  startPos: HTMLDivElement,
  selectedPiece: DOMPiece,
  targetSquare: DOMPiece,
  validMoves: boardPositions[]
) => {
  startPos.dataset.selected = "true";
  movePieceAction(selectedPiece, targetSquare, validMoves, boardState);
  delete startPos.dataset.selected;
  startPos.classList.remove("selected");
  return;
};

const playerBar = (id: string) => `
  <div id="${id}" class="player-bar">
    <span class="player-name"></span>
    <div id="pieces" class="pieces"></div>
    <div id="timer" class="timer"></div>
  </div>
`;

const timeOptions = [1, 3, 5, 10, 30];

board.innerHTML = `
  <div class="board-field">
    ${playerBar("opponent-div")}
    <div id="board-container" class="board-container">
      <div class="board-numbers"></div>
      <div class="board-grid"></div>
      <div class="board-text"></div>
    </div>
    ${playerBar("player-div")}
  </div>
  <div class="board-start">
    <h1>Livechess</h1>
    <fieldset class="time-select">
      <legend>Minutes each</legend>
      ${timeOptions
        .map(
          (minutes, i) => `
        <label>
          <input type="radio" name="time" value="${minutes * 60}" ${i === 0 ? "checked" : ""} />
          <span>${minutes}</span>
        </label>`
        )
        .join("")}
    </fieldset>
    <p>Pick a side to start</p>
    <div class="side-select">
      <button id="white-btn" class="whitebtn"><img src="/pieces/king-white.png" alt="" />White</button>
      <button id="black-btn" class="blackbtn"><img src="/pieces/king-black.png" alt="" />Black</button>
    </div>
  </div>
`;

const startGame = (side: ISides) => {
  const mainView = document.querySelector(".board-start") as HTMLElement;
  const gameView = document.querySelector(".board-field") as HTMLElement;
  const seconds = Number(document.querySelector<HTMLInputElement>("input[name=time]:checked")!.value);
  mainView.style.display = "none";
  gameView.style.display = "block";
  drawChessBoard(side);
  drawChessPieces();
  setTimers(seconds);

  const setupBar = (id: string, barSide: ISides) => {
    const bar = document.getElementById(id) as HTMLElement;
    bar.dataset.cside = barSide;
    bar.querySelector(".player-name")!.textContent = barSide;
    bar.querySelector("#timer")!.textContent = formatTime(seconds);
  };
  setupBar("player-div", side);
  setupBar("opponent-div", side === Sides.White ? Sides.Black : Sides.White);
  setActiveTimer(Sides.White);
};

document.getElementById("black-btn")?.addEventListener("click", () => startGame(Sides.Black));
document.getElementById("white-btn")?.addEventListener("click", () => startGame(Sides.White));
preloadPieces();

movePiece();
