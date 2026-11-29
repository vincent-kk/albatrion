import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import type { JSONSchema } from '@/schema-form/types';

it.each([
  {
    source: '',
    omitEmpty: undefined,
    types: ['string', 'number'],
    output: {},
  },
  {
    source: 'word',
    omitEmpty: undefined,
    types: ['number'],
    output: { p: 'word' },
  },
  {
    source: '2',
    stored: 2,
    omitEmpty: undefined,
    types: ['string', 'number'],
    output: { p: 2 },
  },
  { source: '', omitEmpty: false, types: ['number'], output: { p: '' } },
  {
    source: 'word',
    omitEmpty: false,
    types: ['number'],
    output: { p: 'word' },
  },
  {
    source: '2',
    stored: 2,
    omitEmpty: false,
    types: ['string', 'number'],
    output: { p: 2 },
  },
])(
  'reads a source directly for its type gate with input "$source" and omitEmpty $omitEmpty',
  ({ source, stored = source, omitEmpty, types, output }) => {
    const schema = {
      type: 'object',
      properties: {
        p: {
          type: ['string', 'number'],
          ...(omitEmpty === false && { options: { omitEmpty } }),
        },
      },
      allOf: [
        {
          controls: { active: 'typeof ./p === "string"' },
          properties: { p: { type: 'number' } },
        },
      ],
    } satisfies JSONSchema;
    const { root, thrownErrors } = startSceneRun({ schema }, { p: source });
    const p = root.find('/p');
    if (!p) throw new Error('Expected the directly read field to be live');
    const selected = p.jsonSchema;
    if (typeof selected !== 'object')
      throw new Error('Expected an object schema after type selection');

    expect(thrownErrors).toEqual([]);
    expect({
      source: p.source,
      types: selected.type,
      output: root.outputValue,
    }).toEqual({ source: stored, types, output });
  },
);
