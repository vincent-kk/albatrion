import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { Schema } from '../../../__tests__/step-reference/types';
import { mountPublicTree } from './fixtures/mountPublicTree';

/** Both authored orders, with the second declaration initially inactive. */
const cases: {
  name: string;
  field: Schema;
  first: Schema;
  second: Schema;
  selected: Schema;
  value: unknown;
}[] = [
  {
    name: 'pattern start then end',
    field: { type: 'string' },
    first: { pattern: '^a' },
    second: { pattern: 'b$' },
    selected: { pattern: '^a', allOf: [{ pattern: 'b$' }] },
    value: 'ab',
  },
  {
    name: 'pattern end then start',
    field: { type: 'string' },
    first: { pattern: 'b$' },
    second: { pattern: '^a' },
    selected: { pattern: 'b$', allOf: [{ pattern: '^a' }] },
    value: 'ab',
  },
  {
    name: 'required a then b',
    field: {
      type: 'object',
      properties: { a: { type: 'string' }, b: { type: 'string' } },
    },
    first: { required: ['a'] },
    second: { required: ['b'] },
    selected: { required: ['a', 'b'] },
    value: { a: 'a', b: 'b' },
  },
  {
    name: 'required b then a',
    field: {
      type: 'object',
      properties: { a: { type: 'string' }, b: { type: 'string' } },
    },
    first: { required: ['b'] },
    second: { required: ['a'] },
    selected: { required: ['b', 'a'] },
    value: { a: 'a', b: 'b' },
  },
  {
    name: 'readOnly true then false',
    field: { type: 'string' },
    first: { readOnly: true },
    second: { readOnly: false },
    selected: { readOnly: true },
    value: 'ab',
  },
  {
    name: 'readOnly false then true',
    field: { type: 'string' },
    first: { readOnly: false },
    second: { readOnly: true },
    selected: { readOnly: true },
    value: 'ab',
  },
];

it.each(cases)(
  'publishes the conjunction of $name when both declarations are selected',
  ({ field, first, second, selected, value }) => {
    const schema = {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        x: { ...field, ...first, title: 'Base' },
      },
      allOf: [
        {
          controls: { active: './open' },
          properties: { x: { ...second, title: 'Overlay' } },
        },
      ],
    };
    const data = { open: false, x: value };
    const { at } = mountPublicTree(schema, data);
    const before = step(schema, undefined, { kind: 'load', value: data });
    expect(at('/x').jsonSchema).toMatchObject({ ...first, title: 'Base' });
    expect(
      before.state.committedCallbacks?.schemas.get('/x')?.jsonSchema,
    ).toMatchObject({ ...first, title: 'Base' });

    at('/open').setValue(true);
    const after = step(schema, before.state, { path: '/open', value: true });
    expect(at('/x').jsonSchema).toMatchObject({
      ...selected,
      title: 'Overlay',
    });
    expect(
      after.state.committedCallbacks?.schemas.get('/x')?.jsonSchema,
    ).toMatchObject({ ...selected, title: 'Overlay' });
  },
);
