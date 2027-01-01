import {
  type ClientMessage,
  type OnlineState,
  PING_INTERVAL,
  REPLACED,
  type ServerError,
  type ServerMessage,
} from "../../shared/messages";
import type { ISides, Level } from "../../shared/types";

type OnlineHandlers = {
  onJoined: (side: ISides) => void;
  onState: (state: OnlineState) => void;
  // false when the connection is lost, it's being opened again
  onConnection: (connected: boolean) => void;
  // the server doesn't want this connection, so it isn't opened again
  onStopped: (reason: ServerError | typeof REPLACED) => void;
};

export type NewGame = { side: ISides; seconds: number; computer?: Level };

const TOKEN_KEY = "livechess-token";
const MAX_RETRY_DELAY = 5000;

export const getGameIdFromUrl = () => new URLSearchParams(window.location.search).get("game");

// tells the server which player this browser is, so it gives the same side back
const getToken = (): string => {
  let token = localStorage.getItem(TOKEN_KEY);
  if (!token) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(TOKEN_KEY, token);
  }
  return token;
};

// creates a game when there are options, otherwise joins the one in the address
export const connect = (options: NewGame | undefined, handlers: OnlineHandlers) => {
  const token = getToken();
  let socket: WebSocket;
  let retryDelay = 500;
  let retryTimeout: number | undefined;
  let lastHeard: number;
  let stopped = false;

  const send = (message: ClientMessage) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };

  const stop = (reason: ServerError | typeof REPLACED) => {
    stopped = true;
    clearInterval(watchdog);
    socket.close();
    handlers.onStopped(reason);
  };

  const open = () => {
    clearTimeout(retryTimeout);
    lastHeard = Date.now();
    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    // replaces the earlier one, which might be dead or still trying
    socket?.close();
    const current = new WebSocket(`${protocol}://${window.location.host}/ws`);
    socket = current;

    current.addEventListener("open", () => {
      const gameId = getGameIdFromUrl();
      send(gameId ? { type: "join", token, gameId } : { type: "create", token, ...options });
    });

    current.addEventListener("message", (e: MessageEvent<string>) => {
      if (current !== socket || stopped) return;
      lastHeard = Date.now();
      const message: ServerMessage = JSON.parse(e.data);
      switch (message.type) {
        case "joined":
          retryDelay = 500;
          // the address is the link for the other player, and brings this one back after a reload
          window.history.replaceState(null, "", `?game=${message.gameId}`);
          handlers.onJoined(message.side);
          handlers.onConnection(true);
          break;
        case "state":
          handlers.onState(message.state);
          break;
        case "error":
          stop(message.error);
          break;
        case "ping":
          send({ type: "pong" });
          break;
      }
    });

    current.addEventListener("close", (e) => {
      if (current !== socket || stopped) return;
      if (e.code === REPLACED) stop(REPLACED);
      else retry();
    });
  };

  const retry = () => {
    handlers.onConnection(false);
    clearTimeout(retryTimeout);
    retryTimeout = setTimeout(open, retryDelay);
    retryDelay = Math.min(retryDelay * 2, MAX_RETRY_DELAY);
  };

  // a dead connection doesn't always close by itself, the missing pings tell
  const watchdog = setInterval(() => {
    if (Date.now() - lastHeard < PING_INTERVAL * 2) return;
    open();
    handlers.onConnection(false);
  }, 1000);

  // no need to wait for the next try when the network comes back
  window.addEventListener("online", () => {
    if (!stopped && socket.readyState !== WebSocket.OPEN) open();
  });

  open();
  return { send };
};
