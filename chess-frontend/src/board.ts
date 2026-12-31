import "./style.css";
import { createGame, getGameResult, getTurn, otherSide, playMove } from "../../shared/game";
import { type GameResult, type ISides, Sides, timeOptions } from "../../shared/types";
import { drawChessBoard, drawGame } from "./draw";
import { showGameOver } from "./gameover";
import { setupInput } from "./input";
import { countDown, setActiveTimer, setTimers, stopTimer } from "./timer";

const board = document.querySelector<HTMLDivElement>("#board")!;

const playerBar = (id: string) => `
  <div id="${id}" class="player-bar">
    <span class="player-name"></span>
    <div id="pieces" class="pieces"></div>
    <div id="timer" class="timer"></div>
  </div>
`;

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

// shows the board with the player's own side at the bottom
const showBoard = (side: ISides) => {
  document.querySelector<HTMLElement>(".board-start")!.style.display = "none";
  document.querySelector<HTMLElement>(".board-field")!.style.display = "block";
  const setupBar = (id: string, barSide: ISides) => {
    const bar = document.getElementById(id) as HTMLElement;
    bar.dataset.cside = barSide;
    bar.querySelector(".player-name")!.textContent = barSide;
  };
  setupBar("player-div", side);
  setupBar("opponent-div", otherSide(side));
  drawChessBoard(side);
};

// both players on the same screen
const startLocalGame = (side: ISides, seconds: number) => {
  const game = createGame();
  let gameOver = false;

  const endGame = (result: GameResult) => {
    gameOver = true;
    stopTimer();
    showGameOver(result, getTurn(game));
  };

  showBoard(side);
  drawGame(game);
  setTimers({ white: seconds, black: seconds });
  setActiveTimer(Sides.White);
  setupInput({
    getGame: () => game,
    canMove: () => !gameOver,
    onMove: (from, to, promotion) => {
      if (gameOver || !playMove(game, from, to, promotion)) return;
      drawGame(game);
      const result = getGameResult(game);
      if (result) endGame(result);
      else countDown(getTurn(game), () => endGame("timeout"));
    },
  });
};

const startGame = (side: ISides) => {
  const seconds = Number(document.querySelector<HTMLInputElement>("input[name=time]:checked")!.value);
  startLocalGame(side, seconds);
};

document.getElementById("black-btn")?.addEventListener("click", () => startGame(Sides.Black));
document.getElementById("white-btn")?.addEventListener("click", () => startGame(Sides.White));
