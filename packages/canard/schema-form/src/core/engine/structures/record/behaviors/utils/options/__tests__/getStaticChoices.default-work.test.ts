import { expect, it, vi } from 'vitest';

import { getStaticChoices } from '../getStaticChoices';

it('links optionless effective schemas to one frozen default while keeping each memo lookup', () => {
  const first = { schema: { type: 'string' as const }, hasTypeConflict: false };
  const second = {
    schema: { type: 'number' as const },
    hasTypeConflict: false,
  };
  const freeze = vi.spyOn(Object, 'freeze');
  let left, right, repeated;
  let calls = 0;
  try {
    left = getStaticChoices(first);
    right = getStaticChoices(second);
    repeated = getStaticChoices(first);
    calls = freeze.mock.calls.length;
  } finally {
    freeze.mockRestore();
  }
  expect(calls).toBe(0);
  expect(left).toBe(right);
  expect(repeated).toBe(left);
  expect(left).toEqual({ trim: false });
  expect(Object.isFrozen(left)).toBe(true);
});

it('keeps options independent from the default and leaves authored arrays open', () => {
  const keys = ['second', 'first'];
  const effective = {
    schema: {
      type: 'object' as const,
      options: {
        omitEmpty: false,
        omitTrailingEmpty: true,
        trim: true,
        propertyOrder: keys,
      },
    },
    hasTypeConflict: false,
  };
  const result = getStaticChoices(effective);
  expect(result).toEqual({ trim: true });
  expect(Object.isFrozen(keys)).toBe(false);
  expect(getStaticChoices(effective)).toBe(result);
  expect(getStaticChoices({ schema: true, hasTypeConflict: false })).not.toBe(
    result,
  );
});
