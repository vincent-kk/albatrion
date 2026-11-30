import { expect, it, vi } from 'vitest';

import {
  hiddenOverlap,
  inactiveNestedWrite,
  inactiveTupleWrite,
  revivalThenDeparture,
} from './fixtures/inactiveReactionForms';
import { step } from './step';
import type { Switches } from './types';

it('retains overlapping reaction writes to a hidden child in declaration order', () => {
  const { schema, initial, write } = hiddenOverlap;
  const loaded = step(
    schema,
    undefined,
    { kind: 'load', value: initial },
  );
  const result = step(
    schema,
    loaded.state,
    { path: '', value: write, merge: true },
  );

  expect(result.error).toBeUndefined();
  expect(result.readings.get('')?.output).toEqual({
    on: false,
    o: { p: 'Pp' },
    ...write,
  });
  expect(result.readings.get('/o/q')).toMatchObject({
    isLive: false,
    keptSource: 'Lleaf',
  });
});

it('retains a whole reaction write to a descendant inactive throughout', () => {
  const { schema, initial } = inactiveNestedWrite;
  const loaded = step(
    schema,
    undefined,
    { kind: 'load', value: initial },
  );
  const result = step(
    schema,
    loaded.state,
    { path: '/source', value: true },
  );

  expect(result.error).toBeUndefined();
  expect(result.readings.get('')?.output).toEqual({
    on: false,
    source: true,
  });
  expect(result.readings.get('/object/y')?.keptSource).toBe('y0');
  expect(result.readings.get('/object/nested/q')).toMatchObject({
    isLive: false,
    keptSource: 'newq',
  });
});

it('retains reaction writes to members of a virtual group under a hidden object', () => {
  const { schema, initial } = inactiveTupleWrite;
  const loaded = step(
    schema,
    undefined,
    { kind: 'load', value: initial },
  );
  const result = step(
    schema,
    loaded.state,
    { path: '/source', value: true },
  );

  expect(result.error).toBeUndefined();
  expect(result.readings.get('/box')?.isLive).toBe(false);
  for (const [path, value] of [
    ['/box/m', 'x'],
    ['/box/n', 'y'],
  ])
    expect(result.readings.get(path)).toMatchObject({
      isLive: false,
      keptSource: value,
    });
});

it('applies the final departure resolver to an instance live at the start', () => {
  const { schema, initial, write } = revivalThenDeparture;
  const loaded = step(
    schema,
    undefined,
    { kind: 'load', value: initial },
  );
  const instance = loaded.readings.get('/o/y')?.instance;
  if (instance === undefined) throw new Error('Expected a live leaf');
  const resolver = vi.fn(() => 'resolved');
  const result = step(
    schema,
    loaded.state,
    { path: '', value: write, merge: true },
    { inactiveResolvers: new Map([[instance, [resolver]]]) },
  );

  expect(result.error).toBeUndefined();
  expect(result.readings.get('')?.output).toEqual({
    ...write,
    closeAgain: 'closed',
  });
  expect(result.readings.get('/o/y')).toMatchObject({
    isLive: false,
    keptSource: 'resolved',
  });
  expect(resolver).toHaveBeenCalledOnce();
});

it('restores the caller source of a field live only in a completed middle Solve', () => {
  const { schema, initial } = revivalThenDeparture;
  const loaded = step(
    schema,
    undefined,
    {
      kind: 'load',
      value: { ...initial, on: false },
    },
  );
  const result = step(
    schema,
    loaded.state,
    {
      path: '',
      value: { source: true, o: { y: 'caller' } },
      merge: true,
    },
  );

  expect(result.error).toBeUndefined();
  expect(result.readings.get('')?.output).toEqual({
    on: false,
    source: true,
    closeAgain: 'closed',
  });
  expect(result.readings.get('/o/y')).toMatchObject({
    isLive: false,
    keptSource: 'caller',
  });
});

it('does not count provisional admission before a direct condition is solved', () => {
  const { schema, initial, write } = hiddenOverlap;
  const admission: Switches = {
    undecidedDirectStartsLive: true,
  };
  const loaded = step(
    schema,
    undefined,
    { kind: 'load', value: initial },
    admission,
  );
  const result = step(
    schema,
    loaded.state,
    { path: '', value: write, merge: true },
    admission,
  );

  expect(result.error).toBeUndefined();
  expect(result.readings.get('/o/q')).toMatchObject({
    isLive: false,
    keptSource: 'Lleaf',
  });
});

it('restores a transient array’s extent while settling retained item sources separately', () => {
  const schema = {
    properties: {
      on: { type: 'boolean' },
      list: {
        type: 'array',
        items: { type: 'string', controls: { active: false } },
        controls: {
          active: '/on === true',
          injectTo: (value: unknown) =>
            Array.isArray(value) ? { '../on': false } : {},
        },
      },
      source: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) =>
            value === true
              ? { '../on': true, '../list': ['reaction', 'discarded'] }
              : {},
        },
      },
    },
  };
  const loaded = step(
    schema,
    undefined,
    {
      kind: 'load',
      value: { on: false, list: ['initial'] },
    },
  );
  const result = step(
    schema,
    loaded.state,
    { path: '/source', value: true },
  );

  expect(result.error).toBeUndefined();
  expect(result.readings.get('')?.output).toEqual({
    on: false,
    source: true,
  });
  expect(result.calls).toContainEqual(
    expect.objectContaining({ path: '/list', value: [null, null] }),
  );
  expect(result.readings.get('/list')?.keptSource).toEqual([
    'reaction',
  ]);
  expect(result.readings.has('/list/1')).toBe(false);
});
