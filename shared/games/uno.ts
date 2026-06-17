import type { UnoState, UnoCard, UnoColor, UnoPlayer } from '../schema';

let _cardIdCounter = 0;
function makeCard(color: UnoColor, value: UnoCard['value']): UnoCard {
  return { id: `c${_cardIdCounter++}`, color, value };
}

export function buildDeck(): UnoCard[] {
  _cardIdCounter = 0;
  const colors: UnoColor[] = ['red', 'green', 'blue', 'yellow'];
  const deck: UnoCard[] = [];

  for (const color of colors) {
    deck.push(makeCard(color, '0'));
    for (const val of ['1','2','3','4','5','6','7','8','9','skip','reverse','draw2'] as const) {
      deck.push(makeCard(color, val));
      deck.push(makeCard(color, val));
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push(makeCard('wild', 'wild'));
    deck.push(makeCard('wild', 'wild4'));
  }
  return shuffle(deck);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function canPlay(card: UnoCard, top: UnoCard, activeColor: UnoColor): boolean {
  if (card.value === 'wild' || card.value === 'wild4') return true;
  if (card.color === activeColor) return true;
  if (card.value === top.value) return true;
  return false;
}

export function createInitialState(players: UnoPlayer[]): UnoState {
  let deck = buildDeck();
  const hands: UnoCard[][] = players.map(() => []);

  for (let i = 0; i < 7; i++) {
    for (const hand of hands) {
      hand.push(deck.pop()!);
    }
  }

  // first discard — skip wilds
  let firstCard = deck.pop()!;
  while (firstCard.value === 'wild' || firstCard.value === 'wild4') {
    deck.unshift(firstCard);
    firstCard = deck.pop()!;
  }

  const playersWithHands = players.map((p, i) => ({ ...p, hand: hands[i], saidUno: false }));

  const state = {
    game: 'uno' as const,
    players: playersWithHands,
    currentPlayerIndex: 0,
    direction: 1 as const,
    discardPile: [firstCard],
    drawPileCount: deck.length,
    activeColor: firstCard.color as UnoColor,
    pendingDraw: 0,
    phase: 'playing' as const,
    winner: null,
    lastMessage: `Game started! ${players[0].name}'s turn.`,
    _drawPile: deck,
  };
  return state;
}

type StateWithDeck = UnoState & { _drawPile: UnoCard[] };

export function playCard(
  state: UnoState & { _drawPile: UnoCard[] },
  playerId: string,
  cardId: string,
  chosenColor?: UnoColor
): StateWithDeck {
  const players = state.players.map(p => ({ ...p, hand: [...p.hand] }));
  const playerIndex = players.findIndex(p => p.id === playerId);
  if (playerIndex !== state.currentPlayerIndex) return state;

  const player = players[playerIndex];
  const cardIndex = player.hand.findIndex(c => c.id === cardId);
  if (cardIndex === -1) return state;

  const card = player.hand[cardIndex];
  const top = state.discardPile[state.discardPile.length - 1];

  if (!canPlay(card, top, state.activeColor)) return state;

  player.hand.splice(cardIndex, 1);
  const discardPile = [...state.discardPile, card];

  let activeColor: UnoColor = card.color === 'wild' ? (chosenColor || 'red') : card.color;
  let pendingDraw = 0;
  let direction = state.direction as 1 | -1;
  let message = `${player.name} plays ${card.color} ${card.value}.`;

  if (card.value === 'wild' || card.value === 'wild4') {
    activeColor = chosenColor || 'red';
    message += ` Chose ${activeColor}.`;
  }
  if (card.value === 'wild4') pendingDraw = 4;
  if (card.value === 'draw2') pendingDraw = 2;
  if (card.value === 'reverse') {
    direction = (direction * -1) as 1 | -1;
    if (players.length === 2) {
      // in 2-player, reverse acts like skip
    }
    message += ' Direction reversed!';
  }

  if (player.hand.length === 0) {
    return {
      ...state,
      _drawPile: state._drawPile,
      players,
      discardPile,
      activeColor,
      pendingDraw: 0,
      direction,
      phase: 'finished',
      winner: player.id,
      lastMessage: `🎉 ${player.name} wins!`,
    };
  }

  if (player.hand.length === 1) {
    player.saidUno = false; // needs to say uno
  }

  let nextIndex = state.currentPlayerIndex;
  const total = players.length;

  if (card.value === 'skip') {
    nextIndex = mod(nextIndex + direction * 2, total);
    message += ` Skips ${players[mod(nextIndex - direction, total)]?.name}.`;
  } else if (card.value === 'reverse' && players.length === 2) {
    nextIndex = mod(nextIndex + direction * 2, total);
  } else {
    nextIndex = mod(nextIndex + direction, total);
  }

  if (pendingDraw > 0) {
    // apply draw to next player immediately
    const nextPlayer = players[nextIndex];
    const drawPile = [...state._drawPile];
    for (let i = 0; i < pendingDraw; i++) {
      if (drawPile.length === 0) reshuffleInto(drawPile, discardPile);
      if (drawPile.length > 0) nextPlayer.hand.push(drawPile.pop()!);
    }
    message += ` ${nextPlayer.name} draws ${pendingDraw}!`;
    nextIndex = mod(nextIndex + direction, total);
    return {
      ...state,
      _drawPile: drawPile,
      players,
      currentPlayerIndex: nextIndex,
      direction,
      discardPile,
      drawPileCount: drawPile.length,
      activeColor,
      pendingDraw: 0,
      phase: 'playing',
      lastMessage: message,
    };
  }

  return {
    ...state,
    _drawPile: state._drawPile,
    players,
    currentPlayerIndex: nextIndex,
    direction,
    discardPile,
    drawPileCount: state._drawPile.length,
    activeColor,
    pendingDraw: 0,
    phase: card.value === 'wild' || card.value === 'wild4' ? 'playing' : 'playing',
    lastMessage: message + ` ${players[nextIndex].name}'s turn.`,
  };
}

function reshuffleInto(drawPile: UnoCard[], discardPile: UnoCard[]) {
  if (discardPile.length <= 1) return;
  const top = discardPile[discardPile.length - 1];
  const rest = shuffle(discardPile.slice(0, discardPile.length - 1));
  drawPile.push(...rest);
  discardPile.length = 0;
  discardPile.push(top);
}

export function drawCard(state: StateWithDeck, playerId: string): StateWithDeck {
  const playerIndex = state.players.findIndex(p => p.id === playerId);
  if (playerIndex !== state.currentPlayerIndex) return state;

  const players = state.players.map(p => ({ ...p, hand: [...p.hand] }));
  const drawPile = [...state._drawPile];
  const discardPile = [...state.discardPile];

  if (drawPile.length === 0) reshuffleInto(drawPile, discardPile);

  const player = players[playerIndex];
  if (drawPile.length > 0) {
    const card = drawPile.pop()!;
    player.hand.push(card);
  }

  // After drawing, check if they can play it
  const top = discardPile[discardPile.length - 1];
  const drawnCard = player.hand[player.hand.length - 1];
  let message = `${player.name} draws a card.`;

  const nextIndex = mod(state.currentPlayerIndex + state.direction, players.length);

  return {
    ...state,
    _drawPile: drawPile,
    players,
    discardPile,
    drawPileCount: drawPile.length,
    currentPlayerIndex: nextIndex,
    lastMessage: message + ` ${players[nextIndex].name}'s turn.`,
  };
}

export function botTurn(state: StateWithDeck): StateWithDeck {
  const player = state.players[state.currentPlayerIndex];
  const top = state.discardPile[state.discardPile.length - 1];

  // Find a playable card
  const playable = player.hand.filter(c => canPlay(c, top, state.activeColor));

  if (playable.length === 0) {
    return drawCard(state, player.id);
  }

  // Prefer non-wild action cards, then numbers, then wilds
  const card = playable.sort((a, b) => {
    const priority = (c: UnoCard) => {
      if (c.value === 'wild4') return 4;
      if (c.value === 'wild') return 3;
      if (['skip','reverse','draw2'].includes(c.value)) return 2;
      return 1;
    };
    return priority(a) - priority(b);
  })[0];

  // Choose color for wilds
  let chosenColor: UnoColor | undefined;
  if (card.value === 'wild' || card.value === 'wild4') {
    const counts: Record<string, number> = {};
    for (const c of player.hand) {
      if (c.color !== 'wild') counts[c.color] = (counts[c.color] || 0) + 1;
    }
    chosenColor = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] as UnoColor) || 'red';
  }

  return playCard(state, player.id, card.id, chosenColor);
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}
