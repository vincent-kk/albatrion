import { afterEach, expect, it, vi } from 'vitest';

import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { WriteOption } from '../../../foundations/types/value';
import * as derived from '../../../foundations/utils/cache/derivedRecords';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';
import { readFieldNodeWatchValues } from '../processes/reflect';

afterEach(() => vi.restoreAllMocks());

it('allocates no memo or witness for repeated empty live reads', () => {
  const { root } = createTestTree({ type: 'string' });
  loadFieldNodeAtMount(root, 'value', WriteOption.Overwrite);
  const lookup = vi.spyOn(derived, 'getHostDerived');
  for (let index = 0; index < 100; index++)
    expect(readFieldNodeWatchValues(root)).toBe(EMPTY_ARRAY);
  expect(lookup).not.toHaveBeenCalled();
  expect(root.__watchValues__).toBeUndefined();
  root.isDetached = true;
  expect(readFieldNodeWatchValues(root)).toBe(EMPTY_ARRAY);
});

it('clears real watch values before reusing an empty memo and detaching', () => {
  const { root } = createTestTree({ type: 'string' });
  loadFieldNodeAtMount(root, 'value', WriteOption.Overwrite);
  expect(readFieldNodeWatchValues(root)).toBe(EMPTY_ARRAY);
  root.__schema__ = {
    ...root.__schema__,
    schema: { type: 'string', controls: { watch: ['@'] } },
  };
  root.runtime.context = { watched: true };
  const watched = readFieldNodeWatchValues(root);
  expect(watched).toEqual([root.runtime.context]);
  expect(readFieldNodeWatchValues(root)).toBe(watched);
  root.__schema__ = { ...root.__schema__, schema: { type: 'string' } };
  expect(readFieldNodeWatchValues(root)).toBe(EMPTY_ARRAY);
  const memo = root.__watchValues__;
  const lookup = vi.spyOn(derived, 'getHostDerived');
  expect(readFieldNodeWatchValues(root)).toBe(EMPTY_ARRAY);
  expect(root.__watchValues__).toBe(memo);
  expect(lookup).not.toHaveBeenCalled();
  root.isDetached = true;
  expect(readFieldNodeWatchValues(root)).toBe(EMPTY_ARRAY);
  expect(watched).toEqual([root.runtime.context]);
});

it('retains snapshot memo writes and restores empty live reads', () => {
  const { root } = createTestTree({ type: 'string' });
  loadFieldNodeAtMount(root, 'value', WriteOption.Overwrite);
  const snapshot = {
    schema: { type: 'string' as const, controls: { watch: ['@'] } },
    context: { prior: true },
    outputValue: 'value',
  };
  expect(readFieldNodeWatchValues(root, snapshot)).toEqual([snapshot.context]);
  expect(readFieldNodeWatchValues(root)).toBe(EMPTY_ARRAY);
  const empty = { ...snapshot, schema: { type: 'string' as const } };
  expect(readFieldNodeWatchValues(root, empty)).toBe(EMPTY_ARRAY);
  expect(root.__watchValues__?.values).toBe(EMPTY_ARRAY);
});
