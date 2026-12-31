import { localDay, msUntilLocalMidnight, previousDay } from './day';

// Dates are built from local parts, so these hold in whatever zone they run in.
describe('localDay', () => {
  it('changes exactly at local midnight', () => {
    expect(localDay(new Date(2026, 11, 28, 23, 59, 59, 999))).toBe('2026-12-28');
    expect(localDay(new Date(2026, 11, 29, 0, 0, 0))).toBe('2026-12-29');
  });

  it('pads months and days', () => {
    expect(localDay(new Date(2027, 0, 5))).toBe('2027-01-05');
  });
});

describe('msUntilLocalMidnight', () => {
  it('counts down to the next day', () => {
    expect(msUntilLocalMidnight(new Date(2026, 11, 31, 23, 59, 0))).toBe(60_000);
  });

  it('lands on the next midnight every day of the year, clock changes included', () => {
    for (let d = 1; d <= 365; d++) {
      const now = new Date(2026, 0, d, 12);
      const next = new Date(now.getTime() + msUntilLocalMidnight(now));
      expect(localDay(next)).toBe(localDay(new Date(2026, 0, d + 1, 12)));
      expect(localDay(new Date(next.getTime() - 1))).toBe(localDay(now));
    }
  });
});

describe('previousDay', () => {
  it('crosses months, years and leap days', () => {
    expect(previousDay('2026-12-28')).toBe('2026-12-27');
    expect(previousDay('2027-01-01')).toBe('2026-12-31');
    expect(previousDay('2028-03-01')).toBe('2028-02-29');
  });
});
