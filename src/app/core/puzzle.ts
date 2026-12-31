export const PLAYERS_PER_PUZZLE = 6;

export interface Player {
  name: string;
  context: string;
  value: number;
}

export interface Puzzle {
  id: string;
  /** Local calendar date the puzzle is live, as YYYY-MM-DD. */
  date: string;
  sport: string;
  stat: string;
  /** Date the stat values were correct, as YYYY-MM-DD. */
  asOf: string;
  source: string;
  /** Link text for the source, including any credit its licence asks for. */
  sourceName?: string;
  /** Wording the source requires, shown in full with the result. */
  credit?: string;
  /** Marks made-up data, so the UI can say so. */
  sample?: boolean;
  players: Player[];
}

export interface PuzzleFile {
  puzzles: Puzzle[];
}

/** Player names, highest value first. Names are unique within a puzzle. */
export type Order = readonly string[];

export function solutionOf(puzzle: Puzzle): Order {
  return [...puzzle.players].sort((a, b) => b.value - a.value).map((p) => p.name);
}

/**
 * The order everyone starts from. Seeded by puzzle id, so it is the same for all
 * players, says nothing about the order in the JSON, and is never already solved.
 */
export function startingOrder(puzzle: Puzzle): Order {
  const solution = solutionOf(puzzle);
  const random = seededRandom(puzzle.id);
  // Sort first so that reordering players in the JSON doesn't change the start.
  const order = [...solution].sort();
  do {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
  } while (order.every((name, i) => name === solution[i]));
  return order;
}

/** FNV-1a hash feeding a mulberry32 generator. */
function seededRandom(seed: string): () => number {
  let state = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    state = Math.imul(state ^ seed.charCodeAt(i), 0x01000193);
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
