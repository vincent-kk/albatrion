import { readRetiredObservation } from '@/schema-form/core/__tests__/fixtures/readRetiredObservation';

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
  expect(left).toEqual({
    omitEmpty: true,
    omitTrailingEmpty: false,
    trim: false,
    propertyOrder: [],
  });
  expect(Object.isFrozen(left)).toBe(true);
  expect(Object.isFrozen(readRetiredObservation(left, 'propertyOrder'))).toBe(true);
});

it('keeps options and validated propertyOrder independent from the default and authored arrays', () => {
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
  expect(result).toEqual({
    omitEmpty: false,
    omitTrailingEmpty: true,
    trim: true,
    propertyOrder: ['second', 'first'],
  });
  expect(readRetiredObservation(result, 'propertyOrder')).not.toBe(keys);
  expect(Object.isFrozen(readRetiredObservation(result, 'propertyOrder'))).toBe(true);
  expect(Object.isFrozen(keys)).toBe(false);
  expect(getStaticChoices(effective)).toBe(result);
  expect(getStaticChoices({ schema: true, hasTypeConflict: false })).not.toBe(
    result,
  );
});
