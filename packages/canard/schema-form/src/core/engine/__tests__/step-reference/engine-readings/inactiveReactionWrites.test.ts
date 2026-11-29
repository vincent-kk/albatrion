import { expect, it, vi } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { SetValueOption } from '@/schema-form/core/surface';

import {
  hiddenOverlap,
  inactiveNestedWrite,
  inactiveTupleWrite,
  revivalThenDeparture,
} from '../fixtures/inactiveReactionForms';

it('keeps the winning reaction source at the hidden child of a whole write', () => {
  const { schema, initial, write } = hiddenOverlap;
  const { root, reports } = startSceneRun({ schema }, initial);
  root.setValue(write, SetValueOption.Merge);

  expect(root.outputValue).toEqual({ on: false, o: { p: 'Pp' }, ...write });
  expect(root.inactiveValues).toEqual([{ path: '/o/q', value: 'Lleaf' }]);
  expect(reports).toEqual([]);
});

it('keeps an injected whole write to a descendant inactive throughout', () => {
  const { schema, initial } = inactiveNestedWrite;
  const { root, reports } = startSceneRun({ schema }, initial);
  root.find('/source')?.setValue(true);

  expect(root.outputValue).toEqual({ on: false, source: true });
  expect(root.inactiveValues).toEqual([
    { path: '/object/y', value: 'y0' },
    { path: '/object/nested/q', value: 'newq' },
  ]);
  expect(reports).toEqual([]);
});

it('keeps the members written through a virtual group under a hidden owner', () => {
  const { schema, initial } = inactiveTupleWrite;
  const { root, reports } = startSceneRun({ schema }, initial);
  root.find('/source')?.setValue(true);

  expect(root.find('/box')).toBeNull();
  expect(root.inactiveValues).toEqual([
    { path: '/box/m', value: 'x' },
    { path: '/box/n', value: 'y' },
  ]);
  expect(reports).toEqual([]);
});

it('keeps the revival write after calling the departing instance’s resolver', () => {
  const { schema, initial, write } = revivalThenDeparture;
  const { root, reports } = startSceneRun({ schema }, initial);
  const leaf = root.find('/o/y');
  if (!leaf) throw new Error('Expected a live leaf');
  const resolver = vi.fn(() => 'resolved');
  leaf.onInactive(resolver);
  root.setValue(write, SetValueOption.Merge);

  expect(root.outputValue).toEqual({ ...write, closeAgain: 'closed' });
  expect(root.inactiveValues).toEqual([{ path: '/o/y', value: 'new' }]);
  expect(resolver).toHaveBeenCalledOnce();
  expect(reports).toEqual([]);
});
