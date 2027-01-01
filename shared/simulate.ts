import { Pieces, Sides, type boardPositions, type BoardState, type DOMPiece, type ISides, type Move } from "./types.ts";

export const showValidMoves = (
  selectedPiece: DOMPiece,
  boardState: BoardState[][],
  history: Move[]
): boardPositions[] => {
  const moves: boardPositions[] = [];
  const row = selectedPiece.pos.row;
  const col = selectedPiece.pos.column;
  switch (selectedPiece.piece) {
    case Pieces.Pawn: {
      const direction = selectedPiece.side === Sides.White ? 1 : -1;
      const startRow = selectedPiece.side === Sides.White ? 1 : 6;
      // promotion replaces the pawn on the last row so there should be none, but stay on the board
      if (row + direction < 0 || row + direction > 7) break;
      if (!boardState[row + direction][col]?.piece) {
        moves.push({ row: row + direction, column: col });
        // two squares only when the first one is free too
        if (row === startRow && !boardState[row + 2 * direction][col]?.piece) {
          moves.push({ row: row + 2 * direction, column: col });
        }
      }
      // if enemy piece jumps two rows then we need to create rule for this
      const enPassantSqr = selectedPiece.side === Sides.White ? 4 : 3;
      const enPassantCptrSqr = selectedPiece.side === Sides.White ? 5 : 2;
      for (const dc of [-1, 1]) {
        const targetCol = col + dc;
        const targetRow = row + direction;
        const targetSquare = boardState[targetRow][targetCol];
        if (targetSquare?.piece && targetSquare.side !== selectedPiece.side) {
          moves.push({ row: targetRow, column: targetCol });
        }
      }
      const latestMove = history[history.length - 1];
      if (
        latestMove &&
        latestMove.piece === "pawn" &&
        Math.abs(latestMove.from.row - latestMove.to.row) === 2 &&
        Math.abs(latestMove.to.column - selectedPiece.pos.column) === 1 &&
        selectedPiece.pos.row === enPassantSqr
      ) {
        moves.push({ row: enPassantCptrSqr, column: latestMove.to.column });
      }
      break;
    }
    case Pieces.Rook: {
      const directions = [
        { dr: 1, dc: 0 },
        { dr: -1, dc: 0 },
        { dr: 0, dc: 1 },
        { dr: 0, dc: -1 },
      ];

      for (const { dr, dc } of directions) {
        let r = row + dr;
        let c = col + dc;

        while (r >= 0 && r < 8 && c >= 0 && c < 8) {
          const target = boardState[r][c];
          if (!target?.piece) {
            moves.push({ row: r, column: c });
          } else {
            if (target.side !== selectedPiece.side) {
              moves.push({ row: r, column: c });
            }
            break;
          }
          r += dr;
          c += dc;
        }
      }

      break;
    }
    case Pieces.Knight: {
      const knightMoves = [
        { dr: 2, dc: 1 },
        { dr: 2, dc: -1 },
        { dr: -2, dc: 1 },
        { dr: -2, dc: -1 },
        { dr: 1, dc: 2 },
        { dr: 1, dc: -2 },
        { dr: -1, dc: 2 },
        { dr: -1, dc: -2 },
      ];

      for (const { dr, dc } of knightMoves) {
        const r = row + dr;
        const c = col + dc;
        if (r < 0 || r > 7 || c < 0 || c > 7) continue;

        const target = boardState[r][c];
        if (!target?.piece || target.side !== selectedPiece.side) {
          moves.push({ row: r, column: c });
        }
      }

      break;
    }

    case Pieces.Bishop: {
      const directions = [
        { dr: 1, dc: 1 },
        { dr: 1, dc: -1 },
        { dr: -1, dc: 1 },
        { dr: -1, dc: -1 },
      ];

      for (const { dr, dc } of directions) {
        let r = row + dr;
        let c = col + dc;

        while (r >= 0 && r < 8 && c >= 0 && c < 8) {
          const target = boardState[r][c];
          if (!target?.piece) {
            moves.push({ row: r, column: c });
          } else {
            if (target.side !== selectedPiece.side) moves.push({ row: r, column: c });
            break;
          }
          r += dr;
          c += dc;
        }
      }

      break;
    }

    case Pieces.Queen: {
      const directions = [
        { dr: 1, dc: 0 },
        { dr: -1, dc: 0 },
        { dr: 0, dc: 1 },
        { dr: 0, dc: -1 },
        { dr: 1, dc: 1 },
        { dr: 1, dc: -1 },
        { dr: -1, dc: 1 },
        { dr: -1, dc: -1 },
      ];

      for (const { dr, dc } of directions) {
        let r = row + dr;
        let c = col + dc;

        while (r >= 0 && r < 8 && c >= 0 && c < 8) {
          const target = boardState[r][c];
          if (!target?.piece) {
            moves.push({ row: r, column: c });
          } else {
            if (target.side !== selectedPiece.side) moves.push({ row: r, column: c });
            break;
          }
          r += dr;
          c += dc;
        }
      }

      break;
    }

    case Pieces.King: {
      const directions = [
        { dr: 1, dc: 0 },
        { dr: -1, dc: 0 },
        { dr: 0, dc: 1 },
        { dr: 0, dc: -1 },
        { dr: 1, dc: 1 },
        { dr: 1, dc: -1 },
        { dr: -1, dc: 1 },
        { dr: -1, dc: -1 },
      ];

      for (const { dr, dc } of directions) {
        const r = row + dr;
        const c = col + dc;
        if (r < 0 || r > 7 || c < 0 || c > 7) continue;

        const target = boardState[r][c];
        if (!target?.piece || target.side !== selectedPiece.side) {
          moves.push({ row: r, column: c });
        }
      }
      const homeRow = selectedPiece.side === Sides.White ? 0 : 7;
      if (row !== homeRow || col !== 4) break;
      if (isSquareUnderAttack(selectedPiece.pos, selectedPiece.side, boardState)) break;

      const castlings = [
        { rookColumn: 7, kingColumn: 6, between: [5, 6], kingPasses: 5 },
        { rookColumn: 0, kingColumn: 2, between: [1, 2, 3], kingPasses: 3 },
      ];
      for (const { rookColumn, kingColumn, between, kingPasses } of castlings) {
        const rook = boardState[homeRow][rookColumn];
        if (rook?.piece !== Pieces.Rook || rook.side !== selectedPiece.side) continue;
        if (!canStillCastle(selectedPiece.side, rookColumn, history)) continue;
        if (between.some((c) => boardState[homeRow][c]?.piece)) continue;
        if (isSquareUnderAttack({ row: homeRow, column: kingPasses }, selectedPiece.side, boardState)) continue;
        moves.push({ row: homeRow, column: kingColumn });
      }
      break;
    }
  }
  const pos = getKingSquare(selectedPiece.side, boardState);
  if (!pos) return [];
  return validateSimulatedMoves(pos!, selectedPiece, moves, boardState);
};

// neither the king nor the rook of that corner has moved
export const canStillCastle = (side: ISides, rookColumn: number, history: Move[]): boolean => {
  const homeRow = side === Sides.White ? 0 : 7;
  return !history.some(
    (m) =>
      (m.piece === Pieces.King && m.side === side) ||
      // any move from or to the corner means the original rook is gone
      [m.from, m.to].some((pos) => pos.row === homeRow && pos.column === rookColumn)
  );
};

export const isInCheck = (side: ISides, boardState: BoardState[][]): boolean => {
  const pos = getKingSquare(side, boardState);
  return pos !== undefined && isSquareUnderAttack(pos, side, boardState);
};

const getKingSquare = (side: ISides, boardState: BoardState[][]): boardPositions | undefined => {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const pos = boardState[r][c];
      if (pos) {
        if (pos.piece === Pieces.King && pos.side === side) {
          return { row: r, column: c };
        }
      }
    }
  }
  return undefined;
};

const validateSimulatedMoves = (
  kingPos: boardPositions,
  selectedPiece: DOMPiece,
  moves: boardPositions[],
  boardState: BoardState[][]
) => {
  return moves.filter((m) => {
    const newBoard = boardState.map((row) => row.map((cell) => ({ ...cell })));
    const { row, column } = selectedPiece.pos;
    // en passant: the captured pawn is beside the moving one, not on the target square
    if (selectedPiece.piece === Pieces.Pawn && m.column !== column && !newBoard[m.row][m.column].piece) {
      newBoard[row][m.column] = {};
    }
    newBoard[m.row][m.column] = newBoard[row][column];
    newBoard[row][column] = {};

    const simulatedKingPos = selectedPiece.piece === Pieces.King ? m : kingPos;
    return !isSquareUnderAttack(simulatedKingPos, selectedPiece.side, newBoard);
  });
};

const isSquareUnderAttack = (pos: boardPositions, side: ISides, boardState: BoardState[][]): boolean => {
  const opponent = side === Sides.White ? Sides.Black : Sides.White;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = boardState[r][c];
      if (!piece?.piece || piece.side !== opponent) continue;

      switch (piece.piece) {
        case Pieces.Pawn: {
          const dir = opponent === Sides.White ? 1 : -1;
          for (const dc of [-1, 1]) {
            if (r + dir === pos.row && c + dc === pos.column) return true;
          }
          break;
        }

        case Pieces.Knight: {
          const knightMoves = [
            { dr: 2, dc: 1 },
            { dr: 2, dc: -1 },
            { dr: -2, dc: 1 },
            { dr: -2, dc: -1 },
            { dr: 1, dc: 2 },
            { dr: 1, dc: -2 },
            { dr: -1, dc: 2 },
            { dr: -1, dc: -2 },
          ];
          for (const { dr, dc } of knightMoves) {
            if (r + dr === pos.row && c + dc === pos.column) return true;
          }
          break;
        }

        case Pieces.Bishop:
        case Pieces.Rook:
        case Pieces.Queen: {
          const directions: { dr: number; dc: number }[] = [];

          if (piece.piece === Pieces.Bishop || piece.piece === Pieces.Queen)
            directions.push({ dr: 1, dc: 1 }, { dr: 1, dc: -1 }, { dr: -1, dc: 1 }, { dr: -1, dc: -1 });

          if (piece.piece === Pieces.Rook || piece.piece === Pieces.Queen)
            directions.push({ dr: 1, dc: 0 }, { dr: -1, dc: 0 }, { dr: 0, dc: 1 }, { dr: 0, dc: -1 });

          for (const { dr, dc } of directions) {
            let rr = r + dr;
            let cc = c + dc;
            while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
              const target = boardState[rr][cc];
              if (rr === pos.row && cc === pos.column) return true;
              if (target?.piece) break; // blocked
              rr += dr;
              cc += dc;
            }
          }
          break;
        }

        case Pieces.King: {
          const kingDirs = [
            { dr: 1, dc: 0 },
            { dr: -1, dc: 0 },
            { dr: 0, dc: 1 },
            { dr: 0, dc: -1 },
            { dr: 1, dc: 1 },
            { dr: 1, dc: -1 },
            { dr: -1, dc: 1 },
            { dr: -1, dc: -1 },
          ];
          for (const { dr, dc } of kingDirs) {
            if (r + dr === pos.row && c + dc === pos.column) return true;
          }
          break;
        }
      }
    }
  }

  return false;
};
