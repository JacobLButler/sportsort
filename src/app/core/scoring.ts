import { Order } from './puzzle';

export const MAX_ATTEMPTS = 3;

/** One flag per slot: true where the player is in the correct position. */
export type Marks = readonly boolean[];

export type Outcome = 'playing' | 'won' | 'lost';

export function scoreAttempt(attempt: Order, solution: Order): Marks {
  return solution.map((name, i) => attempt[i] === name);
}

export function outcomeOf(marks: readonly Marks[]): Outcome {
  if (marks.at(-1)?.every(Boolean)) return 'won';
  return marks.length >= MAX_ATTEMPTS ? 'lost' : 'playing';
}

/** Swap two slots. Returns the same order if either slot is locked. */
export function swapSlots(order: Order, locked: Marks, a: number, b: number): Order {
  if (a === b || locked[a] || locked[b]) return order;
  const next = [...order];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

/** Move a player between slots, shifting the others along but never a locked one. */
export function moveSlot(order: Order, locked: Marks, from: number, to: number): Order {
  if (from === to || locked[from] || locked[to]) return order;
  const slots = freeSlots(order, locked);
  const names = slots.map((slot) => order[slot]);
  const [moved] = names.splice(slots.indexOf(from), 1);
  names.splice(slots.indexOf(to), 0, moved);
  const next = [...order];
  slots.forEach((slot, i) => (next[slot] = names[i]));
  return next;
}

/** The unlocked slot closest to a fractional position on the board. */
export function nearestFreeSlot(order: Order, locked: Marks, position: number): number {
  return freeSlots(order, locked).reduce((best, slot) =>
    Math.abs(slot - position) < Math.abs(best - position) ? slot : best,
  );
}

/** The next unlocked slot in a direction, or the same slot if there is none. */
export function nextFreeSlot(order: Order, locked: Marks, from: number, step: 1 | -1): number {
  for (let i = from + step; i >= 0 && i < order.length; i += step) {
    if (!locked[i]) return i;
  }
  return from;
}

function freeSlots(order: Order, locked: Marks): number[] {
  return order.map((_, i) => i).filter((i) => !locked[i]);
}
