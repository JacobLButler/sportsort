import { Puzzle, solutionOf, startingOrder } from './puzzle';

function puzzle(id: string, values = [3, 5, 1, 4, 2]): Puzzle {
  const players = values.map((value) => ({ name: `P${value}`, context: '', value }));
  return { id, date: '2026-12-28', sport: '', stat: '', asOf: '2026-12-28', source: '', players };
}

it('orders the solution from highest to lowest', () => {
  expect(solutionOf(puzzle('x'))).toEqual(['P5', 'P4', 'P3', 'P2', 'P1']);
});

it('starts everyone from the same unsolved order, whatever the JSON order', () => {
  for (let i = 0; i < 300; i++) {
    const start = startingOrder(puzzle(`id-${i}`));
    expect([...start].sort()).toEqual(['P1', 'P2', 'P3', 'P4', 'P5']);
    expect(start).not.toEqual(solutionOf(puzzle(`id-${i}`)));
    expect(startingOrder(puzzle(`id-${i}`, [1, 2, 3, 4, 5]))).toEqual(start);
  }
});
