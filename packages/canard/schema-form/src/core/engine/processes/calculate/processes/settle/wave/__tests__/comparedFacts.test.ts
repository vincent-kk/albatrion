import { isSameValueZero } from '@winglet/common-utils/lib';
import { expect, it } from 'vitest';

import { createSettlementWork } from '../../operate/utils/createSettlementWork';
import { tuplesAgree } from '../utils/decision/tuplesAgree';
import { replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;

it('compares two objects once in a settlement, whichever others are compared between', () => {
  const work = createSettlementWork([]);
  let leaves = 0;
  const same = (left: unknown, right: unknown) => {
    if (typeof left === 'number') leaves++;
    return Object.is(left, right);
  };
  const equal = [{ a: 1 }, { a: 1 }];
  const different = [{ a: 1 }, { a: 2 }];
  for (let reader = 0; reader < 3; reader++) {
    expect(tuplesAgree(work, [equal[0]], [equal[1]], same)).toBe(true);
    expect(tuplesAgree(work, [different[0]], [different[1]], same)).toBe(false);
  }
  expect(leaves).toBe(2);
});

it('keeps the answers of the two comparisons apart', () => {
  const work = createSettlementWork([]);
  const [left, right] = [[{ a: -0 }], [{ a: 0 }]];
  expect(tuplesAgree(work, left, right, Object.is)).toBe(false);
  expect(tuplesAgree(work, left, right, isSameValueZero)).toBe(true);
  expect(tuplesAgree(work, left, right, Object.is)).toBe(false);
});

it('decides again when only the sign of a zero changes', () => {
  const { outputs } = replayInputs(
    {
      type: 'object',
      properties: {
        t: number,
        d: { ...number, controls: { derived: '../t < 2 ? -0 : 0' } },
        g: { ...number, default: 7, controls: { active: '1 / ../d < 0' } },
      },
    },
    { t: 1 },
    [{ set: ['/t', 2] }, { set: ['/t', 1] }, { set: ['/t', 3] }],
  );
  expect(outputs.map((value) => 'g' in (value as object))).toEqual([
    true,
    false,
    true,
    false,
  ]);
});
