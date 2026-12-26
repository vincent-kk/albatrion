import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import type { JSONSchema } from '@/schema-form/types';

import { play } from '../play';

it('stops extra parent steps at the root in derived expressions and gates', () => {
  const schema = {
    type: 'object',
    properties: {
      s: { type: 'number' },
      top: { type: 'number', controls: { derived: '../../../s' } },
      box: {
        type: 'object',
        properties: {
          s: { type: 'number' },
          read: { type: 'number', controls: { derived: '../../../s' } },
        },
        allOf: [
          {
            controls: { active: '../../../s === 3' },
            properties: { matched: { type: 'boolean', default: true } },
          },
        ],
      },
    },
  } satisfies JSONSchema;
  const input = { s: 3, box: { s: 8 } };
  const expected = { s: 3, top: 3, box: { s: 8, read: 3, matched: true } };
  const { root, reports, thrownErrors } = startSceneRun({ schema }, input);
  expect(reports).toEqual([]);
  expect(thrownErrors).toEqual([]);
  expect(root.outputValue).toEqual(expected);
  expect(play(schema, input).readings.get('')?.output).toEqual(expected);
});
