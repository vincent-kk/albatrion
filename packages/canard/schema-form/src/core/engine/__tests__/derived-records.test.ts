import { expect, it } from 'vitest';

import { getHostDerived } from '../foundations/utils/cache/derivedRecords';
import { blueprint } from '../processes/compile';
import { getDeclaredChildNames } from '../structures/blueprint';

it('retains one record per immutable key and starts without eager slots', () => {
  const first = {};
  const second = {};
  expect(Object.keys(getHostDerived(first))).toEqual([]);
  expect(getHostDerived(first)).toBe(getHostDerived(first));
  expect(getHostDerived(first)).not.toBe(getHostDerived(second));
});

it('fills only the requested host slot and reuses its builder result', () => {
  const { root } = blueprint({
    type: 'object',
    properties: { value: { type: 'string', controls: { watch: '/value' } } },
  });
  const record = getHostDerived(root);
  const before = Object.keys(record);
  expect(before).not.toContain('declaredNames');
  const names = getDeclaredChildNames(root);
  expect([...names]).toEqual(['value']);
  expect(Object.keys(record)).toEqual([...before, 'declaredNames']);
  expect(getDeclaredChildNames(root)).toBe(names);
});
