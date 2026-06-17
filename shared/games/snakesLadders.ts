import type { SnakesLaddersState, SLPlayer } from '../schema';

export const SNAKES: Record<number, number> = {
  99: 54, 95: 75, 93: 73, 87: 24, 64: 60,
  62: 19, 56: 53, 49: 11, 47: 26, 16: 6,
};

export const LADDERS: Record<number, number> = {
  2: 38, 7: 14, 8: 31, 15: 26, 21: 42,
  28: 84, 36: 44, 51: 67, 71: 91, 78: 98,
};

export function rollDice(): number {
  return Math.floor(Math.random() * 6) + 1;
}

export function createInitialState(players: SLPlayer[]): SnakesLaddersState {
  return {
    game: 'snakes-ladders',
    players: players.map(p => ({ ...p, position: 0, finished: false })),
    currentPlayerIndex: 0,
    dice: null,
    phase: 'rolling',
    winner: null,
    lastMessage: `${players[0].name}'s turn — roll the dice!`,
    snakes: SNAKES,
    ladders: LADDERS,
  };
}

export function applyRoll(state: SnakesLaddersState): SnakesLaddersState {
  if (state.phase !== 'rolling') return state;

  const players = state.players.map(p => ({ ...p }));
  const player = players[state.currentPlayerIndex];
  const roll = rollDice();
  let newPos = player.position + roll;
  let message = `${player.name} rolled a ${roll}!`;

  if (newPos > 100) {
    newPos = 100 - (newPos - 100); // bounce back
    message += ` Bounced back to ${newPos}.`;
  } else if (newPos === 100) {
    player.position = 100;
    player.finished = true;
    return {
      ...state,
      players,
      dice: roll,
      phase: 'finished',
      winner: player.id,
      lastMessage: `🎉 ${player.name} wins!`,
    };
  } else if (SNAKES[newPos]) {
    const tail = SNAKES[newPos];
    message += ` 🐍 Snake! Slides from ${newPos} down to ${tail}.`;
    newPos = tail;
  } else if (LADDERS[newPos]) {
    const top = LADDERS[newPos];
    message += ` 🪜 Ladder! Climbs from ${newPos} up to ${top}.`;
    newPos = top;
  }

  player.position = newPos;

  // advance to next non-finished player
  let nextIndex = state.currentPlayerIndex;
  const total = players.length;
  let attempts = 0;
  do {
    nextIndex = (nextIndex + 1) % total;
    attempts++;
  } while (players[nextIndex].finished && attempts < total);

  const nextPlayer = players[nextIndex];
  message += ` — ${nextPlayer.name}'s turn.`;

  return {
    ...state,
    players,
    dice: roll,
    currentPlayerIndex: nextIndex,
    phase: 'rolling',
    lastMessage: message,
  };
}

export function botMove(state: SnakesLaddersState): SnakesLaddersState {
  return applyRoll(state);
}

export function isCurrentPlayerBot(state: SnakesLaddersState, players: SLPlayer[]): boolean {
  return players[state.currentPlayerIndex]?.isBot ?? false;
}
