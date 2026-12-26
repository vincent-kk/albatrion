import { expect, it } from 'vitest';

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
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      group: {
        type: 'object',
        controls: { active: '../open' },
        properties: {
          x: { type: 'string', options: { trim: true } },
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
  dispatchSetValue(root.__childrenByName__!.open, true);
  expect(root.__childrenByName__!.group.__childrenByName__!.x.__value__).toBe(
    'caller',
  );
});

it('keeps a field empty after a whole write, an empty merge and an exit in one batch', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      group: {
        type: 'object',
        controls: { active: '../open' },
        properties: { x: { type: 'string' } },
      },
    },
  });
  root.setValue({ open: true, group: { x: 'before' } });
  root.batch(() => {
    root.find('/group')!.setValue({});
    root.find('/group')!.setValue({}, WriteOption.Merge);
    root.find('/open')!.setValue(false);
  });
  root.find('/open')!.setValue(true);
  expect(root.find('/group/x')!.value).toBeUndefined();
});

it('treats a form input merge like a caller merge', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      group: {
        type: 'object',
        controls: { active: '../open' },
        properties: { x: { type: 'string' } },
      },
    },
  });
  dispatchSetValue(root, { open: true, group: { x: 'before' } });
  dispatchWriteInput(root, { open: false, group: {} }, WriteOption.Merge);
  dispatchSetValue(root.__childrenByName__!.open, true);
  expect(root.__childrenByName__!.group.__childrenByName__!.x.__value__).toBe(
    'before',
  );
});

it('keeps omitted descendants below a batched Merge just as a sequential Merge does', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      stable: { type: 'string' },
      group: {
        type: 'object',
        controls: { active: '../open' },
        properties: { x: { type: 'string' } },
      },
    },
  });
  root.setValue({ open: true, stable: 'before', group: { x: 'before' } });
  root.batch(() => {
    root.setValue({ open: false, group: {} }, WriteOption.Merge);
    root.find('/stable')!.setValue('next');
  });
  root.find('/open')!.setValue(true);
  expect(root.find('/group/x')!.value).toBe('before');
});

it.each([false, true])(
  'keeps a field omitted by a closing ancestor write only with merge: merge=%s',
  (merge) => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        group: {
          type: 'object',
          controls: { active: '../open' },
          properties: { x: { type: 'string' } },
        },
      },
    });
    root.setValue({ open: true, group: { x: 'before' } });
    root.setValue(
      { open: false, group: {} },
      merge ? WriteOption.Merge : WriteOption.Overwrite,
    );
    root.find('/open')!.setValue(true);
    expect(root.find('/group/x')!.value).toBe(merge ? 'before' : undefined);
  },
);

it.each([false, true])(
  'keeps the source of a field a batch hid when its value is omitted or explicit: %s',
  (explicit) => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        stable: { type: 'string' },
        value: { type: 'string', controls: { active: '../open' } },
      },
    });
    root.setValue({ open: true, stable: 'before', value: 'before' });
    root.batch(() => {
      root.find('/open')!.setValue(false);
      root.find('/stable')!.setValue('next');
      if (explicit) root.setValue({ value: 'explicit' }, WriteOption.Merge);
    });
    expect(root.inactiveValues).toEqual([{ path: '/value', value: 'before' }]);
    expect(root.outputValue).toEqual({
      open: false,
      stable: 'next',
      ...(explicit && { value: 'explicit' }),
    });
  },
);

it('does not treat an omitted key in a root replacement as an explicit value', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      value: { type: 'string', controls: { active: '../open' } },
    },
  });
  root.setValue({ open: true, value: 'before' });
  root.setValue({ open: false });
  expect(root.inactiveValues).toEqual([]);
});
