import { expect, it, vi } from 'vitest';

import { play } from './play';
import { step } from './step';
import type { Schema } from './types';

/**
 * Give one virtual group a condition guarding its view and both member formulas.
 * @param active - Authored condition at the group address.
 * @returns Object form with the sibling group and its two real members.
 */
function groupForm(active: string): Schema {
  return {
    type: 'object',
    properties: { a: { type: 'number' }, b: { type: 'number' } },
    options: {
      virtual: {
        g: { fields: ['a', 'b'], controls: { active, derived: '[ 1 , 1 ]' } },
      },
    },
  };
}

it('settles both member formulas under the same group condition decision', () => {
  const loaded = play(groupForm('../a === ../b'), {});
  expect(loaded.error).toBeUndefined();
  expect(loaded.failures).toBeUndefined();
  expect(loaded.readings.get('')?.output).toEqual({ a: 1, b: 1 });
  expect(loaded.readings.get('/g')?.value).toEqual([1, 1]);
});

it('reports one failed group condition at its authored group occurrence', () => {
  const cause = new Error('group condition failed');
  const permit = vi.fn(() => {
    throw cause;
  });
  const loaded = step(groupForm('@.permit()'), undefined, {
    kind: 'load',
    value: {},
    context: { permit },
  });
  expect(loaded.readings.get('')?.output).toEqual({});
  expect(loaded.readings.get('/g')?.isLive).toBe(false);
  expect(loaded.failures).toEqual([
    expect.objectContaining({
      kind: 'gate',
      path: '/g',
      schemaPath: '#/options/virtual/g/controls/active',
      cause,
    }),
  ]);
  expect(permit).toHaveBeenCalledTimes(1);
});
