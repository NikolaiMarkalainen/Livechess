import { randomBytes } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { WebSocketServer } from "ws";
import { otherSide } from "../../shared/game.ts";
import { PING_INTERVAL, REPLACED } from "../../shared/messages.ts";
import type { ISides } from "../../shared/types.ts";
import { isComputerFree, isComputerInstalled, startComputer, stopComputers } from "./computer.ts";
import { OnlineGame, send } from "./onlineGame.ts";
import { parseMessage } from "./parse.ts";

// longer than the longest game, so a game is never removed while its clocks are running
const EMPTY_GAME_LIFETIME = 2 * 60 * 60 * 1000;
const MAX_GAMES = 10_000;

type ServerOptions = { port: number; host: string; pingInterval?: number };

export const startServer = async ({
  port,
  host,
  pingInterval = PING_INTERVAL,
}: ServerOptions): Promise<WebSocketServer> => {
  const games = new Map<string, OnlineGame>();
  const server = new WebSocketServer({ port, host, maxPayload: 1024 });

  server.on("connection", (socket) => {
    let seat: { game: OnlineGame; side: ISides } | undefined;
    let lastHeard = Date.now();

    const sit = (game: OnlineGame, side: ISides, token: string) => {
      seat = { game, side };
      game.connect(side, token, socket)?.close(REPLACED);
    };

    socket.on("message", (data) => {
      lastHeard = Date.now();
      const message = parseMessage(data.toString());
      // a connection takes one seat, and only a seated player can move
      const isSeated = seat !== undefined;
      if (!message || (message.type === "move" && !isSeated) || (["create", "join"].includes(message.type) && isSeated)) {
        send(socket, { type: "error", error: "bad-request" });
        return;
      }

      switch (message.type) {
        case "create": {
          if (games.size >= MAX_GAMES) {
            socket.close(1013);
            return;
          }
          const { side, token, seconds, computer } = message;
          if (computer && !(isComputerInstalled() && isComputerFree())) {
            send(socket, { type: "error", error: isComputerInstalled() ? "computer-busy" : "no-computer" });
            return;
          }
          const game = new OnlineGame(seconds, computer);
          games.set(game.id, game);
          if (computer) {
            const computerToken = randomBytes(16).toString("hex");
            game.reserve(otherSide(side), computerToken);
            const { port } = server.address() as AddressInfo;
            startComputer(`ws://127.0.0.1:${port}`, game.id, computer, computerToken);
          }
          sit(game, side, token);
          break;
        }
        case "join": {
          const game = games.get(message.gameId);
          const side = game?.findSide(message.token);
          if (side) sit(game, side, message.token);
          else send(socket, { type: "error", error: game ? "full" : "not-found" });
          break;
        }
        case "move":
          seat.game.move(seat.side, message.from, message.to, message.promotion);
          break;
      }
    });

    // a connection can die without closing, for example when a phone loses its network
    const ping = setInterval(() => {
      if (Date.now() - lastHeard > pingInterval * 2) socket.terminate();
      else send(socket, { type: "ping" });
    }, pingInterval);

    socket.on("error", () => socket.terminate());
    socket.on("close", () => {
      clearInterval(ping);
      seat?.game.disconnect(seat.side, socket);
    });
  });

  const cleanup = setInterval(() => {
    for (const [id, game] of games) {
      if (game.emptySince === undefined || Date.now() - game.emptySince < EMPTY_GAME_LIFETIME) continue;
      game.close();
      games.delete(id);
    }
  }, 60_000);

  server.on("close", () => {
    clearInterval(cleanup);
    stopComputers();
    games.forEach((game) => game.close());
  });

  await once(server, "listening");
  return server;
};
