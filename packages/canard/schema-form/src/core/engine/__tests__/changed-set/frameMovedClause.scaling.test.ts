// The premise that lets the view reach the children of a moved occurrence by the journal alone: at
// every occurrence whose held reading sits at another pointer (an array item moved by a list edit),
// the journal names every child. Counted over the scene families and the scale row
// array-front-insert: `moved` is how many such occurrences the walk met, `children` how many children
// they list, `unnamed` the children whose pointer J does not name, by itself or through a pointer
// below it.
import { describe, expect, it, vi } from 'vitest';

import { prepareScenario } from '../scale-table/fixtures/scenarios/prepareScenario';
import { scenarios } from '../scale-table/fixtures/scenarios/scenarios';
import { sourceEngine } from '../scale-table/fixtures/sourceEngine';
import { disarmFullWalkProbe } from './fixtures/fullWalk/fullWalkProbe';
import { type MovedCount, armMovedCount } from './fixtures/frameMovedClause.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

describe('a moved occurrence: the journal names every child the frame rule would force', () => {

  it('scale array-front-insert at 64, 256 and 1,024', () => {
    const observed: Record<number, MovedCount> = {};
    for (const size of [64, 256, 1024]) {
      const count: MovedCount = { moved: 0, children: 0, unnamed: [] };
      armMovedCount(count, () => `array-front-insert ${size}`);
      try {
        prepareScenario(scenarios['array-front-insert'](size), sourceEngine)();
      } finally {
        disarmFullWalkProbe();
      }
      observed[size] = count;
    }
    // The row's items are leaves: it pins the moved occurrences, the array scenes above pin children.
    const row = { moved: 16, children: 0, unnamed: [] };
    expect(observed).toEqual({ 64: row, 256: row, 1024: row });
  }, 300_000);
});
