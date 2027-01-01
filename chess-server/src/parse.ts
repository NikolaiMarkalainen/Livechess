import type { ClientMessage } from "../../shared/messages.ts";
import { type boardPositions, levels, promotionPieces, Sides, timeOptions } from "../../shared/types.ts";

const isIndex = (value: unknown) => Number.isInteger(value) && (value as number) >= 0 && (value as number) < 8;

const parsePosition = (value: any): boardPositions | undefined =>
  isIndex(value?.row) && isIndex(value?.column) ? { row: value.row, column: value.column } : undefined;

const isToken = (value: unknown) => typeof value === "string" && /^[0-9a-f]{32}$/.test(value);

// messages come from the internet so nothing in them is trusted, returns undefined if it isn't valid
export const parseMessage = (text: string): ClientMessage | undefined => {
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    return undefined;
  }
  switch (data?.type) {
    case "create": {
      const { token, side, seconds, computer } = data;
      if (!isToken(token) || !Object.values(Sides).includes(side) || !timeOptions.includes(seconds / 60)) return;
      if (computer !== undefined && !levels.includes(computer)) return;
      return { type: "create", token, side, seconds, computer };
    }
    case "join": {
      const { token, gameId } = data;
      if (!isToken(token) || typeof gameId !== "string") return;
      return { type: "join", token, gameId };
    }
    case "move": {
      const from = parsePosition(data.from);
      const to = parsePosition(data.to);
      const { promotion } = data;
      if (!from || !to || (promotion !== undefined && !promotionPieces.includes(promotion))) return;
      return { type: "move", from, to, promotion };
    }
    case "pong":
      return { type: "pong" };
  }
  return undefined;
};
