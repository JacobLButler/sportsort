import {
  Marks,
  moveSlot,
  nearestFreeSlot,
  nextFreeSlot,
  outcomeOf,
  scoreAttempt,
  swapSlots,
} from './scoring';

const order = ['a', 'b', 'c', 'd', 'e'];
const open: Marks = [false, false, false, false, false];
const lockB: Marks = [false, true, false, false, false];
const won: Marks = [true, true, true, true, true];

describe('scoreAttempt', () => {
  it('marks only players in the exact position', () => {
    expect(scoreAttempt(['a', 'c', 'b', 'd', 'e'], order)).toEqual([true, false, false, true, true]);
    expect(scoreAttempt(order, order)).toEqual(won);
    expect(scoreAttempt(['b', 'c', 'd', 'e', 'a'], order)).toEqual(open);
  });
});

describe('outcomeOf', () => {
  it('keeps playing until solved or out of attempts', () => {
    expect(outcomeOf([])).toBe('playing');
    expect(outcomeOf([open, lockB])).toBe('playing');
    expect(outcomeOf([open, open, lockB])).toBe('lost');
  });

  it('counts a win on any attempt, including the last', () => {
    expect(outcomeOf([won])).toBe('won');
    expect(outcomeOf([open, open, won])).toBe('won');
  });
});

describe('moving players', () => {
  it('swaps two slots', () => {
    expect(swapSlots(order, open, 0, 3)).toEqual(['d', 'b', 'c', 'a', 'e']);
  });

  it('shifts the players in between when moving', () => {
    expect(moveSlot(order, open, 0, 3)).toEqual(['b', 'c', 'd', 'a', 'e']);
    expect(moveSlot(order, open, 4, 0)).toEqual(['e', 'a', 'b', 'c', 'd']);
  });

  it('never moves a locked player', () => {
    expect(moveSlot(order, lockB, 0, 3)).toEqual(['c', 'b', 'd', 'a', 'e']);
    expect(moveSlot(order, lockB, 1, 3)).toBe(order);
    expect(moveSlot(order, lockB, 0, 1)).toBe(order);
    expect(swapSlots(order, lockB, 0, 1)).toBe(order);
  });

  it('finds unlocked slots', () => {
    expect(nearestFreeSlot(order, lockB, 1.2)).toBe(2);
    expect(nearestFreeSlot(order, open, -3)).toBe(0);
    expect(nextFreeSlot(order, lockB, 0, 1)).toBe(2);
    expect(nextFreeSlot(order, lockB, 0, -1)).toBe(0);
  });
});
