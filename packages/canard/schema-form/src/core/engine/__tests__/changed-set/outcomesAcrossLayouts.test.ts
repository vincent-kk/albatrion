// A Solve reports the latest attempt of each occurrence: an outcome of an earlier layout does not
// survive for an occurrence the final layout reached and did not evaluate (proof review section 4).
// The scene: the array's formula makes one item, so the Solve runs a second layout in which the
// item's own formula supplies `w`; `c` is live only while `w` is absent, and the root declares a
// flag for `c` that throws on an absent `w`. Layout 1 calls the flag and it throws; layout 2 makes
// `c` inactive, so no field selects the flag there.
import { describe, expect, it, vi } from 'vitest';

import type { SolveResult } from '../../settle/types/solve';
import { mountForm } from './fixtures/corpus/mountForm';
import { engineProbe } from './fixtures/probe/engineProbe';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** The scene's schema; `boom` throws on an absent argument. */
const schema = {
  type: 'object',
  properties: {
    list: {
      type: 'array',
      items: {
        type: 'object',
        properties: { w: { type: 'string', controls: { derived: '"x"' } } },
      },
      controls: { derived: '[{}]' },
    },
    c: { type: 'string', controls: { active: '../list/0/w === undefined' } },
  },
  controls: {
    fields: [{ targets: ['c'], controls: { visible: '@.boom(/list/0/w)' } }],
  },
} as const;

/**
 * Load the scene and keep the results of its Solves.
 * @param data - Load input
 * @returns The Solves' results, the flag's arguments in call order and the message the load threw
 */
function loadScene(data: unknown): { results: SolveResult[]; calls: unknown[]; thrown?: string } {
  const results: SolveResult[] = [];
  const calls: unknown[] = [];
  const boom = (value: unknown) => {
    calls.push(value);
    if (value === undefined) throw new Error('absent');
    return true;
  };
  engineProbe.onSolve = ({ result }) => results.push(result);
  try {
    mountForm(schema, data, { boom });
    return { results, calls };
  } catch (error) {
    return { results, calls, thrown: String(error) };
  } finally {
    engineProbe.onSolve = undefined;
  }
}

/** The failed evaluations a Solve reports, by declaration. */
const readFailures = (result: SolveResult) =>
  result.evaluations.flatMap(({ declaration, error }) => (error ? [String(declaration)] : []));

describe('an equation outcome of an earlier layout of the Solve', () => {
  it('is not reported for an occurrence the final layout does not evaluate', () => {
    const scene = loadScene({});
    expect(scene.calls).toEqual([undefined]);
    expect(scene.thrown).toBeUndefined();
    expect(scene.results.map(readFailures)).toEqual([[]]);
    const fresh = loadScene({ list: [{ w: 'x' }] });
    expect(fresh).toEqual({ results: [expect.anything()], calls: [] });
    expect(fresh.results.map(readFailures)).toEqual([[]]);
  });
});
