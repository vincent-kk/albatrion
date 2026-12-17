import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../../../__tests__/fixtures/createDispatchTree';
import { play } from '../../../../../__tests__/step-reference/play';
import { step } from '../../../../../__tests__/step-reference/step';
import { dispatchMount, dispatchPush, dispatchSetValue } from '../../../../dispatch';

/** One field declared an object while `numeric` is not true and a number list while it is. */
const alternatives = {
  type: 'object',
  properties: { numeric: { type: 'boolean' } },
  allOf: [
    {
      controls: { active: './numeric !== true' },
      properties: {
        value: { type: 'object', properties: { label: { type: 'string' } } },
      },
    },
    {
      controls: { active: './numeric === true' },
      properties: { value: { type: 'array', items: { type: 'number' } } },
    },
  ],
};

it('publishes the selected array alternative of a field, which accepts a push', () => {
  const value = { numeric: false, value: { label: 'a' } };
  const loaded = play(alternatives, value);
  const switched = step(alternatives, loaded.state, {
    path: '/numeric',
    value: true,
  });
  const pushed = step(alternatives, switched.state, {
    kind: 'push',
    path: '/value',
    value: 7,
  });
  const { root } = createDispatchTree(alternatives);
  dispatchMount(root, value);
  dispatchSetValue(root.__childrenByName__!.numeric, true);
  const field = root.__childrenByName__!.value;
  expect(field.blueprintNode.kind).toBe('array');
  expect(dispatchPush(field, 7)).toBe(1);
  expect(root.__outputValue__).toEqual(pushed.readings.get('')?.output);
});

it('publishes the type list of the selected same-kind alternative on the same record', () => {
  const schema = {
    type: 'object',
    properties: { later: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: './later !== true' },
        properties: { shared: { type: ['string', 'number'] } },
      },
      {
        controls: { active: './later === true' },
        properties: { shared: { type: ['string', 'boolean'] } },
      },
    ],
  };
  const value = { later: false, shared: 'x' };
  const reference = step(schema, play(schema, value).state, {
    path: '/later',
    value: true,
  });
  const { root } = createDispatchTree(schema);
  dispatchMount(root, value);
  const record = root.__childrenByName__!.shared;
  dispatchSetValue(root.__childrenByName__!.later, true);
  expect(root.__childrenByName__!.shared).toBe(record);
  expect(record.schemaType).toEqual(['string', 'boolean']);
  expect(reference.readings.get('/shared')?.types).toEqual([
    'string',
    'boolean',
  ]);
});
