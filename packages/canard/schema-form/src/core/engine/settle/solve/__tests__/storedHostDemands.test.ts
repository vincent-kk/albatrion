import { expect, it } from 'vitest';

import { CheckpointDemands } from '../utils/projection/candidate/rows/CheckpointDemands';

it('withdraws one stored-subtree demand without moving its neighboring channels', () => {
  const first = new CheckpointDemands(undefined, 0);
  const range = first.append(0, 0, 17, [
    ['raw', '/a'],
    ['subtreeRaw', '/host'],
    ['suffixes', '/rows', 3],
  ]);
  if (!range) throw new Error('Expected installed demand coordinates');
  const complete = first.finish(() => {});
  const update = new CheckpointDemands(complete.pages, complete.count);
  expect([...update.readers(range)]).toEqual([17]);
  const withdrawn: unknown[] = [];
  update.withdraw(0, range, 17, (...fact) => withdrawn.push(fact));
  expect(withdrawn).toEqual([
    ['raw', '/a'],
    ['subtreeRaw', '/host'],
    ['suffixes', '/rows', 3],
  ]);
  update.append(0, range, 19, [['subtreeRaw', '/other']]);
  const next = update.finish((_, current) => {
    expect([...update.readers(current)]).toEqual([19]);
  });
  expect(next.count).toBe(complete.count);
});
