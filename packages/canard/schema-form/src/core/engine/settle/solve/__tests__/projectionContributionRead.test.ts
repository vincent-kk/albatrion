import { expect, it, vi } from 'vitest';

import { projectField } from '../utils/projection/projectField';
import { readProjectionOutput } from '../utils/projection/readProjectionOutput';
import { readVirtualTuples } from '../utils/projection/readVirtualTuples';
import { makeSolveInput } from './makeSolveInput';

/** Project mixed own keys and positional routes through real input sources. */
function projectPositions() {
  const input = makeSolveInput({
    type: 'object',
    properties: {
      list: {
        type: 'array',
        prefixItems: [{ type: 'object', properties: { number: { type: 'number' } } }],
        items: { type: 'number' },
      },
      sibling: { type: 'number' },
    },
  }, { list: [{ number: 11 }, undefined], sibling: 2 });
  return projectField({
    input,
    expressions: new Map(),
    decisions: new Map(),
    computed: new Map(),
    tupleEvaluations: new Map(),
    arrayPositions: new Map(),
    recursivePositions: new Map(),
  }, input.blueprint.root, []);
}

it('resolves a nested scalar without observing either plain ancestor', () => {
  const root = projectPositions();
  const list = root.children[0];
  const readRoot = vi.fn(() => undefined);
  const readList = vi.fn(() => undefined);
  Object.defineProperty(root, 'output', { get: readRoot });
  Object.defineProperty(list, 'output', { get: readList });
  expect(readProjectionOutput(root, '/list/0/number')).toBe(11);
  expect(readRoot).not.toHaveBeenCalled();
  expect(readList).not.toHaveBeenCalled();
});

it('keeps the output placeholder for a field with no positional contribution', () => {
  const root = projectPositions();
  expect(readProjectionOutput(root, '/list/1')).toBeNull();
  expect(readProjectionOutput(root, '/list/01')).toBeUndefined();
});

it('shares the child list when it contains no admitted virtual tuple', () => {
  const { children } = projectPositions();
  expect(readVirtualTuples(children)).toBe(children);
});
