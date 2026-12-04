import { expect, it, vi } from 'vitest';

import { EMPTY_FIELD_MEMORY } from '../../utils/modelState/emptyFieldMemory';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it('reports derived source installs in breadth-first order after preorder allocation', () => {
  const input = makeSolveInput({
    type: 'object',
    properties: {
      deep: {
        type: 'object',
        controls: { derived: '({ leaf: 1 })' },
        properties: { leaf: { type: 'number', controls: { derived: '2' } } },
      },
      shallow: { type: 'number', controls: { derived: '3' } },
    },
  }, { deep: { leaf: 2 }, shallow: 0 });
  const result = solve(input);
  if (result.kind !== 'solved') throw new Error('Expected a complete layout');
  expect([...result.view.fields.values()].map(({ path }) => path)).toEqual([
    [], ['deep'], ['deep', 'leaf'], ['shallow'],
  ]);
  expect(result.derivedAdvance.map(({ instance, value }) => [
    result.view.fields.get(instance)?.path,
    value,
  ])).toEqual([
    [['deep'], { leaf: 1 }],
    [['shallow'], 3],
    [['deep', 'leaf'], 2],
  ]);
});

it('clears a retired lifetime after the live derived advances', () => {
  const input = makeSolveInput({ type: 'number', controls: { derived: '2' } }, 0);
  const result = solve({
    ...input,
    memory: new Map([
      [8, { ...EMPTY_FIELD_MEMORY, derivedKey: { declaration: 'retired', inputs: [] } }],
    ]),
    previouslyLiveInstances: new Set([8]),
    nextInstance: 9,
  });
  if (result.kind !== 'solved') throw new Error('Expected a complete layout');
  expect(result.derivedAdvance.map(({ instance, key }) => [instance, key?.declaration]))
    .toEqual([[9, '#/controls/derived'], [8, undefined]]);
});

it('skips enumerating the preceding lifetimes when all remain live', () => {
  const input = makeSolveInput({ type: 'number' }, 1);
  const source = input.sources.get('root');
  if (!source) throw new Error('Expected an installed root');
  const previouslyLiveInstances = new Set([0]);
  const enumerate = vi.spyOn(previouslyLiveInstances, Symbol.iterator);
  const result = solve({
    ...input,
    sources: new Map([['root', { ...source, instance: 0 }]]),
    previouslyLiveInstances,
    nextInstance: 1,
  });
  if (result.kind !== 'solved') throw new Error('Expected a complete layout');
  expect([...result.view.fields.keys()]).toEqual([0]);
  expect(result.derivedAdvance).toEqual([]);
  expect(enumerate).not.toHaveBeenCalled();
});
