// The diagnostic view of a Solve that ends in a budget error reads the failing layout's decision
// register after the Solve abandoned its relation (D137): a flag behind the exhausted loop is
// blocked and contributes nothing (default flags), and a flag outside it keeps the value the
// register holds for it. The scene: `x` and `y` grow without bound once `on` is true; `h` reads
// `x`; `g` reads only `u`, so the failing Solve borrows its decision from the load.
import { describe, expect, it, vi } from 'vitest';

import type { SolveResult } from '../../settle/types/solve';
import { mountForm } from './fixtures/corpus/mountForm';
import { requireAt } from './fixtures/corpus/writeAt';
import { readPointer } from './fixtures/journal/observeJournal';
import { engineProbe } from './fixtures/probe/engineProbe';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

const schema = {
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    u: { type: 'string' },
    x: { type: 'number', controls: { derived: '../on ? (../y ?? 0) + 1 : 0' } },
    y: { type: 'number', controls: { derived: '../on ? (../x ?? 0) + 1 : 0' } },
    g: { type: 'string', controls: { visible: '../u === "a"' } },
    h: { type: 'string', controls: { readOnly: '../x === 0' } },
  },
} as const;

/**
 * The flags of `/g` and `/h` in the view each Solve returned: the solved view, or the diagnostic.
 * @param result - One Solve's result
 * @returns The kind of the result and the two fields' flags
 */
function readFlags(result: SolveResult) {
  const view = result.kind === 'solved' ? result.view : result.diagnostic;
  const flags: Record<string, unknown> = {};
  for (const reading of view.fields.values()) {
    const pointer = readPointer(reading);
    if (pointer === '/g' || pointer === '/h') flags[pointer] = reading.flags;
  }
  return { kind: result.kind, flags };
}

describe('the diagnostic view of a Solve that ends in a budget error', () => {
  it('shows default flags behind the exhausted loop and the held flag outside it', () => {
    const results: SolveResult[] = [];
    engineProbe.onSolve = ({ result }) => results.push(result);
    try {
      const root = mountForm(schema, { on: false, u: '' });
      expect(() => requireAt(root, '/on').setValue(true)).toThrow('Settlement budget exceeded at /on');
    } finally {
      engineProbe.onSolve = undefined;
    }
    expect(results.map(readFlags)).toEqual([
      {
        kind: 'solved',
        flags: {
          '/g': { visible: false, readOnly: false, disabled: false },
          '/h': { visible: true, readOnly: true, disabled: false },
        },
      },
      {
        kind: 'budget',
        flags: {
          '/g': { visible: false, readOnly: false, disabled: false },
          '/h': { visible: true, readOnly: false, disabled: false },
        },
      },
    ]);
  });
});
