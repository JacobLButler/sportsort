import { shareText } from './share';

const none = [false, false, false, false, false];
const all = [true, true, true, true, true];

describe('shareText', () => {
  it('has one row per attempt used', () => {
    expect(shareText('2026-12-28', [[true, false, false, false, true], all], 'en-GB')).toBe(
      'SportSort, 28 Dec 2026: 2/3\n🟩⬜⬜⬜🟩\n🟩🟩🟩🟩🟩',
    );
  });

  it('shows a loss as X', () => {
    expect(shareText('2026-12-28', [none, none, none], 'en-GB')).toContain(': X/3\n');
  });
});
