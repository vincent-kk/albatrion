import { vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { SolvedView } from '../../../types/solvedState';
import * as solver from '../../solve';
import * as equations from '../../utils/graph/settleEquations';

/**
 * Run canonical edits while retaining only the selected view.
 * @param partial - Whether each selected version observes a single borrowed field
 * @returns The final selected view and weak handles for views, readings and temporary roots.
 */
export function runBorrowedReachability(partial: boolean) {
  const solve = vi.spyOn(solver, 'solve');
  const layout = vi.spyOn(equations, 'settleEquations');
  try {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          changed: { type: 'number' },
          box: { type: 'object', properties: { a: { type: 'number' }, b: { type: 'string' } } },
          end: { type: 'string' },
        },
      },
      defaultValue: { changed: 0, box: { a: 1, b: 'old' }, end: 'kept' },
    });
    root.find('/changed')?.setValue(1);
    const initial = solve.mock.results.at(-1);
    const input = solve.mock.calls.at(-1)?.[0];
    if (initial?.type !== 'return' || initial.value.kind !== 'solved' || !input?.canonicalBindings)
      throw new Error('Missing canonical reachability fixture');
    const changed = [...input.sources].find(([, source]) => source.path.at(-1) === 'changed');
    const instance = [...initial.value.view.fields.values()]
      .find(({ context }) => context.dataPath === '/end')?.instance;
    if (!changed || instance === undefined || changed[1].rawContainer !== undefined)
      throw new Error('Missing fixture field');
    const [slot, source] = changed;
    let view: SolvedView = initial.value.view;
    let nextInstance = initial.value.nextInstance;
    const initialLayout = layout.mock.results.at(-1);
    let temporaryRoot = initialLayout?.type === 'return' ? initialLayout.value.root : undefined;
    solve.mockClear();
    const snapshots: WeakRef<object>[][] = [];
    for (let edit = 0; edit <= 256; edit++) {
      const previous = view;
      if (edit === 1 || edit === 16 || edit === 256) {
        if (!temporaryRoot) throw new Error('Missing Solve projection root');
        snapshots.push([new WeakRef(previous), new WeakRef(previous.fields), new WeakRef(temporaryRoot)]);
      }
      const replacement = { ...source, value: edit + 1 };
      const sources = new Map(input.sources);
      sources.set(slot, replacement);
      layout.mockClear();
      const result = solver.solve({
        ...input,
        sources,
        canonicalBindings: {
          ...input.canonicalBindings,
          previous,
          edits: new Map([[slot, replacement]]),
          registerProjectionUndo: undefined,
        },
        previouslyLiveInstances: new Set(previous.fields.keys()),
        nextInstance,
      });
      if (result.kind !== 'solved') throw new Error('Expected fixed-width Solve');
      view = result.view;
      nextInstance = result.nextInstance;
      const reached = layout.mock.results.at(-1);
      if (reached?.type !== 'return') throw new Error('No temporary root was produced');
      temporaryRoot = reached.value.root;
      solve.mockClear();
      if (partial) view.fields.get(instance);
    }
    return { selected: view, snapshots };
  } finally {
    layout.mockRestore();
    solve.mockRestore();
  }
}
