import type { SequenceState, SequencePlayer, SequenceTeam, SeqCard, Suit, Rank } from '../schema';
import { SEQUENCE_BOARD } from '../schema';

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

let _seqId = 0;
function buildSequenceDeck(): SeqCard[] {
  _seqId = 0;
  const suits: Suit[] = ['S', 'H', 'D', 'C'];
  const ranks: Rank[] = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
  const deck: SeqCard[] = [];
  for (let d = 0; d < 2; d++) {
    for (const suit of suits) {
      for (const rank of ranks) {
        deck.push({ id: `s${_seqId++}`, suit, rank });
      }
    }
  }
  return shuffle(deck);
}

export function cardKey(card: SeqCard): string {
  return `${card.rank}${card.suit}`;
}

export function getBoardPositions(key: string): Array<[number, number]> {
  const positions: Array<[number, number]> = [];
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 10; c++) {
      if (SEQUENCE_BOARD[r][c] === key) positions.push([r, c]);
    }
  }
  return positions;
}

export function isOneEyedJack(card: SeqCard): boolean {
  return card.rank === 'J' && (card.suit === 'S' || card.suit === 'H');
}

export function isTwoEyedJack(card: SeqCard): boolean {
  return card.rank === 'J' && (card.suit === 'C' || card.suit === 'D');
}

export function isJack(card: SeqCard): boolean {
  return card.rank === 'J';
}

function handSize(totalPlayers: number): number {
  if (totalPlayers <= 2) return 7;
  if (totalPlayers <= 4) return 6;
  return 5;
}

export function createInitialState(
  players: SequencePlayer[],
  teams: SequenceTeam[],
  sequencesNeeded: number
): SequenceState {
  let deck = buildSequenceDeck();
  const hs = handSize(players.length);

  const playersWithHands = players.map(p => ({
    ...p,
    hand: deck.splice(0, hs),
  }));

  const board: (number | null)[][] = Array.from({ length: 10 }, () => Array(10).fill(null));

  return {
    game: 'sequence',
    players: playersWithHands,
    teams,
    board,
    currentPlayerIndex: 0,
    deckCount: deck.length,
    winner: null,
    phase: 'playing',
    lastMessage: `${players[0].name}'s turn.`,
    sequencesNeeded,
    _deck: deck,
  } as SequenceState & { _deck: SeqCard[] };
}

export function playCard(
  stateIn: SequenceState & { _deck: SeqCard[] },
  playerId: string,
  cardId: string,
  row: number,
  col: number
): SequenceState & { _deck: SeqCard[] } {
  const state = stateIn;
  const playerIndex = state.players.findIndex(p => p.id === playerId);
  if (playerIndex !== state.currentPlayerIndex) return state;

  const players = state.players.map(p => ({ ...p, hand: [...p.hand] }));
  const player = players[playerIndex];
  const cardIndex = player.hand.findIndex(c => c.id === cardId);
  if (cardIndex === -1) return state;

  const card = player.hand[cardIndex];
  const board = state.board.map(r => [...r]);
  let message = '';
  let deck = [...state._deck];

  if (isOneEyedJack(card)) {
    // Remove an opponent's chip
    if (board[row][col] !== null && board[row][col] !== player.team) {
      board[row][col] = null;
      message = `${player.name} uses a one-eyed Jack to remove a chip!`;
    } else {
      return state; // invalid
    }
  } else if (isTwoEyedJack(card)) {
    // Place chip anywhere vacant (that isn't a corner or already occupied)
    if (board[row][col] !== null || SEQUENCE_BOARD[row][col] === null) {
      return state; // invalid
    }
    board[row][col] = player.team;
    message = `${player.name} uses a two-eyed Jack to place anywhere!`;
  } else {
    // Normal card
    const key = cardKey(card);
    const cellCard = SEQUENCE_BOARD[row][col];
    if (cellCard !== key) return state; // wrong position
    if (board[row][col] !== null) return state; // occupied
    board[row][col] = player.team;
    message = `${player.name} plays ${key}.`;
  }

  // Remove card from hand and draw new one
  player.hand.splice(cardIndex, 1);
  if (deck.length > 0) {
    player.hand.push(deck.pop()!);
  }

  // Check for sequences
  const teams = state.teams.map(t => ({ ...t }));
  const newSeqs = countSequences(board);
  for (const team of teams) {
    team.sequences = newSeqs[team.id] || 0;
  }

  // Check win
  for (const team of teams) {
    if (team.sequences >= state.sequencesNeeded) {
      return {
        ...state,
        players,
        teams,
        board,
        _deck: deck,
        deckCount: deck.length,
        phase: 'finished',
        winner: team.id,
        lastMessage: `🎉 Team ${team.label} wins!`,
      };
    }
  }

  const nextIndex = (state.currentPlayerIndex + 1) % players.length;
  message += ` ${players[nextIndex].name}'s turn.`;

  return {
    ...state,
    players,
    teams,
    board,
    _deck: deck,
    deckCount: deck.length,
    currentPlayerIndex: nextIndex,
    lastMessage: message,
  };
}

// Count complete sequences for each team
export function countSequences(board: (number | null)[][]): Record<number, number> {
  const counts: Record<number, number> = {};

  const mark = (cells: Array<[number, number]>, teamId: number) => {
    counts[teamId] = (counts[teamId] || 0) + 1;
  };

  const check = (cells: Array<[number, number]>) => {
    const chips: Array<number | null | 'corner'> = cells.map(([r, c]) => {
      if (SEQUENCE_BOARD[r][c] === null) return 'corner'; // wild corner
      return board[r][c];
    });

    // Group by team (corners count for any team)
    const teams = new Set(chips.filter(v => typeof v === 'number')) as Set<number>;
    for (const team of teams) {
      const count = chips.filter(v => v === team || v === 'corner').length;
      if (count === 5) mark(cells, team);
    }
  };

  // Horizontal
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c <= 5; c++) {
      check([[r,c],[r,c+1],[r,c+2],[r,c+3],[r,c+4]]);
    }
  }
  // Vertical
  for (let c = 0; c < 10; c++) {
    for (let r = 0; r <= 5; r++) {
      check([[r,c],[r+1,c],[r+2,c],[r+3,c],[r+4,c]]);
    }
  }
  // Diagonal (TL→BR)
  for (let r = 0; r <= 5; r++) {
    for (let c = 0; c <= 5; c++) {
      check([[r,c],[r+1,c+1],[r+2,c+2],[r+3,c+3],[r+4,c+4]]);
    }
  }
  // Diagonal (TR→BL)
  for (let r = 0; r <= 5; r++) {
    for (let c = 4; c < 10; c++) {
      check([[r,c],[r+1,c-1],[r+2,c-2],[r+3,c-3],[r+4,c-4]]);
    }
  }

  return counts;
}

export function botTurn(state: SequenceState & { _deck: SeqCard[] }): SequenceState & { _deck: SeqCard[] } {
  const player = state.players[state.currentPlayerIndex];

  for (const card of player.hand) {
    if (isTwoEyedJack(card)) {
      // Place on best empty spot
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 10; c++) {
          if (SEQUENCE_BOARD[r][c] !== null && state.board[r][c] === null) {
            return playCard(state, player.id, card.id, r, c);
          }
        }
      }
    }
    if (isOneEyedJack(card)) {
      // Remove any opponent chip
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 10; c++) {
          if (state.board[r][c] !== null && state.board[r][c] !== player.team) {
            return playCard(state, player.id, card.id, r, c);
          }
        }
      }
      continue;
    }
    if (isJack(card)) continue;

    const key = cardKey(card);
    const positions = getBoardPositions(key);
    for (const [r, c] of positions) {
      if (state.board[r][c] === null) {
        return playCard(state, player.id, card.id, r, c);
      }
    }
  }

  // discard dead card (no playable card found) — just advance turn
  const players = state.players.map(p => ({ ...p, hand: [...p.hand] }));
  const p = players[state.currentPlayerIndex];
  let deck = [...state._deck];
  if (p.hand.length > 0) {
    p.hand.splice(0, 1);
    if (deck.length > 0) p.hand.push(deck.pop()!);
  }
  const nextIndex = (state.currentPlayerIndex + 1) % players.length;
  return {
    ...state,
    players,
    _deck: deck,
    deckCount: deck.length,
    currentPlayerIndex: nextIndex,
    lastMessage: `${p.name} discards. ${players[nextIndex].name}'s turn.`,
  };
}
