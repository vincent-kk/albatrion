import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import * as solver from '../solve';
import { censusBorrowedLifetime } from './fixtures/censusBorrowedLifetime';

it.each([false, true])('seals fixed-width borrowed versions without predecessor roots (partial %s)', (partial) => {
  const spy = vi.spyOn(solver, 'solve');
  const stable = (() => {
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
      const before = spy.mock.results.at(-1);
      const input = spy.mock.calls.at(-1)?.[0];
      if (before?.type !== 'return' || before.value.kind !== 'solved' || !input?.canonicalBindings)
        throw new Error('Missing canonical installed fixture');
      return { input, view: before.value.view, nextInstance: before.value.nextInstance, canonical: input.canonicalBindings };
    } finally { spy.mockRestore(); }
  })();
  const borrowedInstance = [...stable.view.fields.values()]
    .find(({ context }) => context.dataPath === '/end')?.instance;
  if (borrowedInstance === undefined) throw new Error('Missing unchanged borrowed field');
  let current = stable.view;
  let nextInstance = stable.nextInstance;
  const samples = [];
  const changed = [...stable.input.sources].find(([, source]) => source.path.at(-1) === 'changed');
  if (!changed) throw new Error('Missing installed scalar');
  const sources = new Map(stable.input.sources);
  for (let operation = 0; operation <= 256; operation++) {
    const old = current;
    const [slot, source] = changed;
    if (source.rawContainer !== undefined) throw new Error('Expected a scalar source binding');
    const replacement = { ...source, value: operation + 1 };
    sources.set(slot, replacement);
    const result = solver.solve({
      ...stable.input,
      sources: new Map(sources),
      canonicalBindings: {
        ...stable.canonical,
        previous: old,
        edits: new Map([[slot, replacement]]),
        registerProjectionUndo: undefined,
      },
      previouslyLiveInstances: new Set(old.fields.keys()),
      nextInstance,
    });
    if (result.kind !== 'solved') throw new Error('Expected fixed-width Solve');
    current = result.view;
    nextInstance = result.nextInstance;
    if (partial) current.fields.get(borrowedInstance);
    if (operation === 1 || operation === 16 || operation === 256)
      samples.push(censusBorrowedLifetime([old, current]));
  }
  console.info('BORROWED_CENSUS', JSON.stringify({ partial, samples }));
  expect(samples.map(({ predecessorClosures, temporaryRoots }) => [predecessorClosures, temporaryRoots]))
    .toEqual([[0, 0], [0, 0], [0, 0]]);
  const first = samples[0];
  expect(samples).toEqual([first, first, first]);
});
