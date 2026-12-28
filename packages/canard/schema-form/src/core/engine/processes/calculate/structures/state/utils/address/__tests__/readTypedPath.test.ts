import { expect, it } from 'vitest';

import {
  compile,
  findOccurrence,
  openCapturedForm,
} from '../../../../../__tests__/fixtures/openCapturedForm';
import { readRecursiveLayoutKey } from '../readRecursiveLayoutKey';
import { readTypedPath } from '../readTypedPath';

const rowsOf = (type: string, on: number) => ({
  controls: { active: `/on === ${on}` },
  properties: { l: { type: 'array', items: { type } } },
});

it.each([
  ['first', 0, ['1', '3']],
  ['second', 1, [1, 3]],
])('finds the position of a row that shows its %s type', (_, on, shown) => {
  const form = openCapturedForm(
    compile({
      type: 'object',
      properties: { on: { type: 'number' } },
      allOf: [rowsOf('string', 0), rowsOf('number', 1)],
    }),
    { on, l: [1, 3] },
  );
  const { state } = form;
  const row = findOccurrence(
    form,
    (id) => state.live[id] && state.solved[id] === shown[1],
  );
  const [list] = readRecursiveLayoutKey(state, state.parent[row]);
  expect(readTypedPath(state, row)).toEqual(['l', 1]);
  expect(readRecursiveLayoutKey(state, row)).toEqual([list, 1]);
});
