import { expect, it } from 'vitest';

import type { ReplayOperation } from './fixtures/defaultReplay/types';
import { createBorrowArrayPlacement } from './fixtures/defaultReplay/generateBorrowReplays/createBorrowArrayPlacement';

it('follows a moved item in child writes and observations and waits after its removal', () => {
  const draws = [3, 0, 1, 1, 3, 1, 1, 0];
  const writes = (path: string): ReplayOperation[] => [{ kind: 'write', path, value: 7 }];
  const placement = createBorrowArrayPlacement('/rows', {
    schema: { type: 'number' }, value: 2, features: [],
    observePaths: ['/rows/0'], actions: [() => writes('/rows/0')],
  }, (bound) => {
    const next = draws.shift();
    if (next === undefined || next >= bound) throw new Error('Unexpected array planner draw');
    return next;
  });
  const [edit, move, , write] = placement.actions;
  expect(move()).toStrictEqual([{ kind: 'move', path: '/rows', from: 0, to: 2 }]);
  expect(write()).toStrictEqual(writes('/rows/2'));
  expect(placement.observePaths).toStrictEqual(['/rows/0', '/rows/2']);
  expect(edit()).toStrictEqual([{ kind: 'remove', path: '/rows', index: 2 }]);
  expect(write()).toStrictEqual([]);
  expect(write(new Set())).toStrictEqual([
    { kind: 'insert', path: '/rows', index: 0, value: 2 },
    ...writes('/rows/0'),
  ]);
  expect(draws).toStrictEqual([]);
});
