import { type ChildProcess, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Level } from "../../shared/types.ts";

const folder = fileURLToPath(new URL("../../chess-ai/", import.meta.url));
const python = process.env.CHESS_AI_PYTHON ?? `${folder}.venv/bin/python`;

// each one keeps a processor core busy while it thinks
const MAX_COMPUTERS = 4;

const computers = new Set<ChildProcess>();

export const isComputerInstalled = () => existsSync(python);

export const isComputerFree = () => computers.size < MAX_COMPUTERS;

// starts a python program that joins the game like any other player
export const startComputer = (url: string, gameId: string, level: Level, token: string) => {
  const computer = spawn(python, ["player.py", url, gameId, level], {
    cwd: folder,
    env: { ...process.env, LIVECHESS_TOKEN: token },
    stdio: ["ignore", "inherit", "inherit"],
  });
  computers.add(computer);
  computer.on("error", (error) => {
    console.error("Could not start the computer player", error);
    computers.delete(computer);
  });
  computer.on("exit", () => computers.delete(computer));
};

export const stopComputers = () => computers.forEach((computer) => computer.kill());
