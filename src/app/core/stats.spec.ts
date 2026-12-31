import { EMPTY_STATS, currentStreak, isStats, recordGame, winRate } from './stats';

describe('recordGame', () => {
  const one = recordGame(EMPTY_STATS, '2026-12-31', true, 2);

  it('records a win on the right attempt', () => {
    expect(one).toEqual({ played: 1, wins: [0, 1, 0], streak: 1, bestStreak: 1, lastPlayed: '2026-12-31' });
  });

  it('extends the streak the next day, across a year end', () => {
    expect(recordGame(one, '2027-01-01', true, 1).streak).toBe(2);
  });

  it('restarts the streak after a missed day', () => {
    expect(recordGame(one, '2027-01-02', true, 1).streak).toBe(1);
  });

  it('ends the streak on a loss but keeps the best', () => {
    const lost = recordGame(one, '2027-01-01', false, 3);
    expect(lost).toMatchObject({ played: 2, wins: [0, 1, 0], streak: 0, bestStreak: 1 });
    expect(winRate(lost)).toBe(50);
  });

  it('counts each day once and ignores earlier days', () => {
    expect(recordGame(one, '2026-12-31', true, 1)).toBe(one);
    expect(recordGame(one, '2026-12-30', true, 1)).toBe(one);
  });
});

describe('currentStreak', () => {
  const stats = { ...EMPTY_STATS, streak: 4, lastPlayed: '2026-12-28' };

  it('survives until a whole day is missed', () => {
    expect(currentStreak(stats, '2026-12-28')).toBe(4);
    expect(currentStreak(stats, '2026-12-29')).toBe(4);
    expect(currentStreak(stats, '2026-12-30')).toBe(0);
  });
});

describe('isStats', () => {
  it('rejects damaged data', () => {
    expect(isStats(EMPTY_STATS)).toBe(true);
    for (const bad of [null, 'x', {}, { ...EMPTY_STATS, wins: [1] }]) expect(isStats(bad)).toBe(false);
  });
});
