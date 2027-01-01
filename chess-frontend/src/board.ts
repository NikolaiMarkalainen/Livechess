import "./style.css";
import { createGame, getGameResult, getTurn, otherSide, playMove } from "../../shared/game";
import { type OnlineState, REPLACED, type ServerError } from "../../shared/messages";
import { type GameResult, type ISides, type Level, levels, Sides, timeOptions } from "../../shared/types";
import { drawChessBoard, drawGame } from "./draw";
import { showEndDialog, showGameOver } from "./gameover";
import { clearSelection, setupInput } from "./input";
import { connect, getGameIdFromUrl, type NewGame } from "./online";
import { countDown, setActiveTimer, setTimers, stopTimer } from "./timer";

const board = document.querySelector<HTMLDivElement>("#board")!;

const playerBar = (id: string) => `
  <div id="${id}" class="player-bar">
    <span class="player-name"></span>
    <span class="player-status"></span>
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
    <div class="start-options">
      <fieldset class="segments">
        <legend>Play</legend>
        <label><input type="radio" name="mode" value="online" checked /><span>Online</span></label>
        <label><input type="radio" name="mode" value="computer" /><span>Computer</span></label>
        <label><input type="radio" name="mode" value="local" /><span>Same screen</span></label>
      </fieldset>
      <fieldset class="segments level-select">
        <legend>Level</legend>
        ${levels
          .map(
            (level) => `
          <label>
            <input type="radio" name="level" value="${level}" ${level === "medium" ? "checked" : ""} />
            <span>${level}</span>
          </label>`
          )
          .join("")}
      </fieldset>
      <fieldset class="segments">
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
    <div class="start-message" hidden>
      <p id="message" role="status"></p>
      <div id="invite" class="invite" hidden>
        <input id="invite-link" readonly aria-label="Game link" />
        <button id="copy-btn">Copy</button>
      </div>
      <button id="back-btn">New game</button>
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

// replaces the start options with a message, and the link to send when there is one
const showMessage = (text: string, inviteLink?: string) => {
  document.querySelector<HTMLElement>(".start-options")!.hidden = true;
  document.querySelector<HTMLElement>(".start-message")!.hidden = false;
  document.getElementById("message")!.textContent = text;
  document.getElementById("invite")!.hidden = !inviteLink;
  document.querySelector<HTMLInputElement>("#invite-link")!.value = inviteLink ?? "";
};

const setStatus = (id: string, text: string) => {
  document.querySelector(`#${id} .player-status`)!.textContent = text;
};

const stopMessages: Record<ServerError, string> = {
  full: "This game already has two players.",
  // the server keeps games in memory, so they are gone if it restarts
  "not-found": "This game no longer exists.",
  "bad-request": "Something went wrong with this game.",
  "no-computer": "The computer player isn't installed on the server. The README tells how.",
  "computer-busy": "The computer is playing too many games right now. Try again in a while.",
};

// against the computer or someone on another device, the server decides what the board and clocks are
const startOnlineGame = (options?: NewGame) => {
  let side: ISides;
  let state: OnlineState | undefined;
  let connected = false;
  // from sending a move until the server answers
  let waiting = false;

  const canMove = () => connected && !waiting && !state.result && getTurn(state.game) === side;

  const showState = (next: OnlineState) => {
    const firstState = !state?.started;
    const moved = next.game.history.length !== state?.game.history.length;
    state = next;
    waiting = false;
    if (!state.started) {
      showMessage("Send this link to your friend. The game starts when they open it.", window.location.href);
      return;
    }
    if (firstState) {
      showBoard(side);
      if (state.computer) {
        document.querySelector("#opponent-div .player-name")!.textContent = `Computer, ${state.computer}`;
      }
      setupInput({
        getGame: () => state.game,
        canMove,
        onMove: (from, to, promotion) => {
          if (!canMove()) return;
          waiting = true;
          connection.send({ type: "move", from, to, promotion });
        },
      });
    }
    if (moved) clearSelection();
    drawGame(state.game);
    setTimers(state.timeLeft);
    const starting = state.computer && state.game.history.length === 0;
    setStatus("opponent-div", state.opponentConnected ? "" : starting ? "Starting" : "Disconnected");

    const turn = getTurn(state.game);
    if (state.result) {
      stopTimer();
      setActiveTimer(turn);
      showGameOver(state.result, turn);
    } else if (state.game.history.length > 0) {
      // the server sends the result when the time is up
      countDown(turn, () => {});
    } else {
      setActiveTimer(turn);
    }
  };

  const connection = connect(options, {
    onJoined: (joinedSide) => (side = joinedSide),
    onState: showState,
    onConnection: (isConnected) => {
      connected = isConnected;
      waiting = false;
      if (state?.started) setStatus("player-div", connected ? "" : "Reconnecting");
      else if (!connected) showMessage("Can't reach the server, trying again.");
    },
    onStopped: (reason) => {
      connected = false;
      if (reason === REPLACED) {
        if (state?.started) setStatus("player-div", "Opened in another tab");
        else showMessage("This game is open in another tab.");
      } else if (state?.started) {
        stopTimer();
        setStatus("player-div", "");
        showEndDialog(stopMessages[reason]);
      } else {
        showMessage(stopMessages[reason]);
      }
    },
  });
};

const startGame = (side: ISides) => {
  const checked = (name: string) => document.querySelector<HTMLInputElement>(`input[name=${name}]:checked`)!.value;
  const seconds = Number(checked("time"));
  const mode = checked("mode");
  if (mode === "local") {
    startLocalGame(side, seconds);
  } else {
    showMessage("Connecting");
    const computer = mode === "computer" ? (checked("level") as Level) : undefined;
    startOnlineGame({ side, seconds, computer });
  }
};

document.getElementById("black-btn")?.addEventListener("click", () => startGame(Sides.Black));
document.getElementById("white-btn")?.addEventListener("click", () => startGame(Sides.White));
document.getElementById("back-btn")?.addEventListener("click", () => {
  window.location.assign(window.location.pathname);
});
document.getElementById("copy-btn")?.addEventListener("click", async (e) => {
  const input = document.querySelector<HTMLInputElement>("#invite-link")!;
  input.select();
  // the clipboard is only available on https and localhost, otherwise the link stays selected
  await navigator.clipboard?.writeText(input.value);
  if (navigator.clipboard) (e.target as HTMLElement).textContent = "Copied";
});

// opened from a link, or reloaded in the middle of a game
if (getGameIdFromUrl()) {
  showMessage("Connecting");
  startOnlineGame();
}
