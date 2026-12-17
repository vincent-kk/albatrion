import { expect, it, vi } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { WriteOption } from '../../../foundations/types/value';
import {
  dispatchBatch,
  dispatchFinishInput,
  dispatchSetValue,
  dispatchWriteInput,
} from '../../dispatch';

it('uses the last committed value when a later batch member closes the field', () => {
  const resolver = vi.fn(() => 'resolved');
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      group: {
        type: 'object',
        controls: { active: '../open' },
        properties: {
          x: {
            type: 'string',
            options: { trim: true },
            controls: { inactiveValue: resolver },
          },
        },
      },
    },
  });
  dispatchSetValue(root, { open: true, group: { x: 'before' } });
  const x = root.__childrenByName__!.group.__childrenByName__!.x;
  dispatchBatch(root, () => {
    dispatchSetValue(x, ' caller ');
    dispatchFinishInput(x);
    dispatchSetValue(root.__childrenByName__!.open, false);
  });
  expect(resolver).toHaveBeenCalledExactlyOnceWith(
    'caller',
    expect.objectContaining({ dataPath: '/group/x' }),
  );
  dispatchSetValue(root.__childrenByName__!.open, true);
  expect(root.__childrenByName__!.group.__childrenByName__!.x.__value__).toBe(
    'resolved',
  );
});

it('runs the departure resolver after a whole write followed by an empty merge', () => {
  const resolver = vi.fn(() => 'resolved');
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      group: {
        type: 'object',
        controls: { active: '../open' },
        properties: {
          x: { type: 'string', controls: { inactiveValue: resolver } },
        },
      },
    },
  });
  root.setValue({ open: true, group: { x: 'before' } });
  root.batch(() => {
    root.find('/group')!.setValue({});
    root.find('/group')!.setValue({}, WriteOption.Merge);
    root.find('/open')!.setValue(false);
  });
  expect(resolver).toHaveBeenCalledTimes(1);
  root.find('/open')!.setValue(true);
  expect(root.find('/group/x')!.value).toBe('resolved');
});

it('treats a form input merge like a caller merge', () => {
  const resolver = vi.fn(() => 'resolved');
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      group: {
        type: 'object',
        controls: { active: '../open' },
        properties: {
          x: { type: 'string', controls: { inactiveValue: resolver } },
        },
      },
    },
  });
  dispatchSetValue(root, { open: true, group: { x: 'before' } });
  dispatchWriteInput(root, { open: false, group: {} }, WriteOption.Merge);
  expect(resolver).toHaveBeenCalledTimes(1);
  dispatchSetValue(root.__childrenByName__!.open, true);
  expect(root.__childrenByName__!.group.__childrenByName__!.x.__value__).toBe(
    'resolved',
  );
});

it('keeps omitted descendants below a batched Merge just as a sequential Merge does', () => {
  const resolver = vi.fn(() => 'resolved');
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      stable: { type: 'string' },
      group: {
        type: 'object',
        controls: { active: '../open' },
        properties: {
          x: { type: 'string', controls: { inactiveValue: resolver } },
        },
      },
    },
  });
  root.setValue({ open: true, stable: 'before', group: { x: 'before' } });
  root.batch(() => {
    root.setValue({ open: false, group: {} }, WriteOption.Merge);
    root.find('/stable')!.setValue('next');
  });
  expect(resolver).toHaveBeenCalledTimes(1);
  root.find('/open')!.setValue(true);
  expect(root.find('/group/x')!.value).toBe('resolved');
});

it.each([false, true])(
  'runs the departure resolver for ancestor writes with or without merge: merge=%s',
  (merge) => {
    const resolver = vi.fn(() => 'resolved');
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        group: {
          type: 'object',
          controls: { active: '../open' },
          properties: {
            x: { type: 'string', controls: { inactiveValue: resolver } },
          },
        },
      },
    });
    root.setValue({ open: true, group: { x: 'before' } });
    root.setValue(
      { open: false, group: {} },
      merge ? WriteOption.Merge : WriteOption.Overwrite,
    );
    expect(resolver).toHaveBeenCalledTimes(1);
    root.find('/open')!.setValue(true);
    expect(root.find('/group/x')!.value).toBe('resolved');
  },
);

it.each([false, true])(
  'distinguishes omitted and explicit batch values: %s',
  (explicit) => {
    const resolver = vi.fn(() => 'resolved');
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        stable: { type: 'string' },
        value: {
          type: 'string',
          controls: { active: '../open', inactiveValue: resolver },
        },
      },
    });
    root.setValue({ open: true, stable: 'before', value: 'before' });
    root.batch(() => {
      root.find('/open')!.setValue(false);
      root.find('/stable')!.setValue('next');
      if (explicit) root.setValue({ value: 'explicit' }, WriteOption.Merge);
    });
    expect(resolver).toHaveBeenCalledTimes(1);
    expect(root.inactiveValues).toEqual([
      { path: '/value', value: explicit ? 'explicit' : 'resolved' },
    ]);
  },
);

it('does not treat an omitted key in a root replacement as an explicit value', () => {
  const resolver = vi.fn(() => 'resolved');
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      value: {
        type: 'string',
        controls: { active: '../open', inactiveValue: resolver },
      },
    },
  });
  root.setValue({ open: true, value: 'before' });
  root.setValue({ open: false });
  expect(resolver).toHaveBeenCalledTimes(1);
  expect(root.inactiveValues).toEqual([{ path: '/value', value: 'resolved' }]);
});
