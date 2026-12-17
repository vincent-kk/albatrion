import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { FormWarningCode } from '@/schema-form/errors';

import { namedSlotSchema as schema } from '../fixtures/slotOriginals';
import { expectResetScope } from './fixtures/expectResetScope';
import { startSlotHistory } from './fixtures/startSlotHistory';

it('refuses a retired instance while resetting the slot by path', () => {
  const twin = startSceneRun({ schema }, { k: 'b', x: '3' }).root;
  const { root, reports, advance, reference } = startSlotHistory(schema, {
    k: 'a',
    x: '3',
  });
  const instance = reference().readings.get('/x')!.instance;
  const retired = root.find('/x')!;
  advance({ path: '/k', value: 'b' }, () => root.find('/k')!.setValue('b'));
  const current = root.find('/x')!;
  expect(current).not.toBe(retired);
  advance({ kind: 'resetHeld', instance }, () => retired.resetSubtree());
  expect(reference().warnings).toEqual(['detached-write']);
  expect(current.value).toBe(7);
  expect(reports.map(({ code }) => code)).toEqual([
    FormWarningCode.DetachedNodeWrite,
  ]);
  advance({ kind: 'reset', path: '/x' }, () => root.find('/x')!.resetSubtree());
  expect(root.find('/x')).toBe(current);
  expectResetScope(root, twin, '/x');
});
