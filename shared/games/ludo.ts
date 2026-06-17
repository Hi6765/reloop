import type { LudoState, LudoPlayer, LudoPiece, LudoColor } from '../schema';

// Ludo path: pieces travel positions 0-55 (0=just started, 55=just before home, 56=home)
// Safe squares on the main track (relative positions)
const SAFE_POSITIONS = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

export function rollDice(): number {
  return Math.floor(Math.random() * 6) + 1;
}

export function getValidMoves(player: LudoPlayer, roll: number): number[] {
  const moves: number[] = [];
  for (const piece of player.pieces) {
    if (piece.position === 56) continue; // already home
    if (piece.position === -1) {
      // needs a 6 to start
      if (roll === 6) moves.push(piece.id);
    } else {
      const newPos = piece.position + roll;
      if (newPos <= 56) moves.push(piece.id);
    }
  }
  return moves;
}

export function movePiece(
  state: LudoState,
  playerId: string,
  pieceId: number
): LudoState {
  if (state.phase !== 'choosing' || state.dice === null) return state;

  const players = state.players.map(p => ({
    ...p,
    pieces: p.pieces.map(pc => ({ ...pc })),
  }));

  const playerIndex = players.findIndex(p => p.id === playerId);
  if (playerIndex !== state.currentPlayerIndex) return state;

  const player = players[playerIndex];
  const piece = player.pieces.find(pc => pc.id === pieceId);
  if (!piece) return state;

  const roll = state.dice;
  let message = '';

  if (piece.position === -1) {
    piece.position = 0;
    message = `${player.name} brings a piece out!`;
  } else {
    piece.position += roll;
    message = `${player.name} moves to position ${piece.position}.`;
  }

  // Check capture (only on main track positions 0-50, not safe squares)
  if (piece.position <= 50) {
    for (let i = 0; i < players.length; i++) {
      if (i === playerIndex) continue;
      for (const opPiece of players[i].pieces) {
        if (opPiece.position === piece.position && !SAFE_POSITIONS.has(piece.position)) {
          opPiece.position = -1;
          message += ` 💥 Sends ${players[i].name}'s piece home!`;
        }
      }
    }
  }

  // Check if piece reached home
  if (piece.position === 56) {
    message += ` 🏠 ${player.name}'s piece reaches home!`;
  }

  // Check if player has all pieces home
  const allHome = player.pieces.every(pc => pc.position === 56);
  if (allHome) {
    player.finished = true;
    return {
      ...state,
      players,
      phase: 'finished',
      winner: player.id,
      lastMessage: `🎉 ${player.name} wins!`,
    };
  }

  // Got a 6 → player goes again; otherwise advance turn
  let nextIndex = state.currentPlayerIndex;
  let nextPhase: LudoState['phase'] = 'rolling';
  let consecutiveSixes = state.consecutiveSixes;

  if (roll === 6) {
    consecutiveSixes++;
    if (consecutiveSixes >= 3) {
      consecutiveSixes = 0;
      nextIndex = advancePlayer(players, nextIndex);
      message += ' 3 sixes in a row — turn forfeited!';
    } else {
      message += ` Rolled a 6 — ${player.name} goes again!`;
    }
  } else {
    consecutiveSixes = 0;
    nextIndex = advancePlayer(players, nextIndex);
    message += ` ${players[nextIndex].name}'s turn.`;
  }

  return {
    ...state,
    players,
    currentPlayerIndex: nextIndex,
    dice: roll === 6 && consecutiveSixes < 3 ? roll : null,
    phase: nextPhase,
    consecutiveSixes,
    validMoves: [],
    lastMessage: message,
  };
}

function advancePlayer(players: LudoPlayer[], current: number): number {
  let next = (current + 1) % players.length;
  let attempts = 0;
  while (players[next].finished && attempts < players.length) {
    next = (next + 1) % players.length;
    attempts++;
  }
  return next;
}

export function applyRoll(state: LudoState): LudoState {
  if (state.phase !== 'rolling') return state;

  const roll = rollDice();
  const player = state.players[state.currentPlayerIndex];
  const validMoves = getValidMoves(player, roll);

  let message = `${player.name} rolled a ${roll}!`;

  if (validMoves.length === 0) {
    // no valid moves — skip turn
    const nextIndex = advancePlayer(state.players, state.currentPlayerIndex);
    message += ' No valid moves. Turn skipped.';
    return {
      ...state,
      dice: roll,
      currentPlayerIndex: nextIndex,
      phase: 'rolling',
      validMoves: [],
      consecutiveSixes: 0,
      lastMessage: message,
    };
  }

  if (validMoves.length === 1 && !state.players[state.currentPlayerIndex].isBot) {
    // auto-select if only one option (human)
    // still show choosing for auto-move
  }

  return {
    ...state,
    dice: roll,
    phase: 'choosing',
    validMoves,
    lastMessage: message + ' Choose a piece to move.',
  };
}

export function botTurn(state: LudoState): LudoState {
  let s = applyRoll(state);
  if (s.phase === 'choosing' && s.validMoves.length > 0) {
    const player = s.players[s.currentPlayerIndex];
    // Strategy: prefer to capture, then move furthest piece
    let bestPieceId = s.validMoves[0];
    let bestScore = -1;
    for (const pieceId of s.validMoves) {
      const piece = player.pieces.find(pc => pc.id === pieceId)!;
      const newPos = piece.position === -1 ? 0 : piece.position + s.dice!;
      let score = newPos;
      // bonus for starting a piece
      if (piece.position === -1) score += 5;
      if (score > bestScore) { bestScore = score; bestPieceId = pieceId; }
    }
    s = movePiece(s, player.id, bestPieceId);
  }
  return s;
}

export function createInitialState(players: LudoPlayer[]): LudoState {
  const colors: LudoColor[] = ['red', 'blue', 'green', 'yellow'];
  return {
    game: 'ludo',
    players: players.map((p, i) => ({
      ...p,
      color: colors[i % 4],
      pieces: [0,1,2,3].map(id => ({ id, position: -1 })),
      finished: false,
    })),
    currentPlayerIndex: 0,
    dice: null,
    phase: 'rolling',
    winner: null,
    validMoves: [],
    consecutiveSixes: 0,
    lastMessage: `${players[0].name}'s turn — roll the dice!`,
  };
}
