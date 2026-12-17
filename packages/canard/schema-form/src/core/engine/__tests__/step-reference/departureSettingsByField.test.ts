import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';

it('retains the position and empty source of each item opting out of its array departure clear', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '../open', unsetOnInactive: true },
        items: { type: 'string', controls: { unsetOnInactive: false } },
      },
    },
  };
  const cleared = play(
    schema,
    { open: true, list: ['first', 'mid', 'last'] },
    {
      path: '/list/1',
      value: undefined,
    },
  );
  const hidden = step(schema, cleared.state, { path: '/open', value: false });
  expect(hidden.readings.get('/list')).toMatchObject({ keptSource: undefined });
  expect(hidden.readings.get('/list/0')).toMatchObject({ keptSource: 'first' });
  expect(hidden.readings.get('/list/1')).toMatchObject({ keptSource: null });
  expect(hidden.readings.get('/list/2')).toMatchObject({ keptSource: 'last' });

  const reopened = step(schema, hidden.state, { path: '/open', value: true });
  expect(reopened.readings.get('/list')?.output).toEqual([
    'first',
    null,
    'last',
  ]);
  const middleSlotId = cleared.state.sources.children
    .get('list')
    ?.children.get('1')?.id;
  expect(middleSlotId).toBeDefined();
  expect(
    reopened.state.sources.children.get('list')?.children.get('1')?.id,
  ).toBe(middleSlotId);
});

it('uses the nearest leaving field with a setting and honors a child replacement and opt-out', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      box: {
        type: 'object',
        controls: { active: '../open', unsetOnInactive: true },
        properties: {
          clear: { type: 'string' },
          replace: { type: 'string', controls: { inactiveValue: 'after' } },
          keep: {
            type: 'object',
            controls: { unsetOnInactive: false },
            properties: { x: { type: 'string' } },
          },
        },
      },
    },
  };
  const reopened = play(
    schema,
    {
      open: true,
      box: { clear: 'before', replace: 'before', keep: { x: 'kept' } },
    },
    { path: '/open', value: false },
    { path: '/open', value: true },
  );
  expect(reopened.readings.get('/box')?.output).toEqual({
    replace: 'after',
    keep: { x: 'kept' },
  });
});

it('gives the departing container replacement to the children without settings of their own', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      list: {
        type: 'array',
        controls: {
          active: '../open',
          inactiveValue: ['replace', 'ignored', 'new'],
        },
        items: { type: 'string' },
        prefixItems: [
          { type: 'string' },
          { type: 'string', controls: { unsetOnInactive: false } },
        ],
      },
    },
  };
  const reopened = play(
    schema,
    { open: true, list: ['first', 'keep'] },
    { path: '/open', value: false },
    { path: '/open', value: true },
  );
  expect(reopened.readings.get('/list')?.output).toEqual([
    'replace',
    'keep',
    'new',
  ]);
});
