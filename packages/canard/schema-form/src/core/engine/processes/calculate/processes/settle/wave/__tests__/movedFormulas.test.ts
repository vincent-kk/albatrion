import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';
import { active, list, number, object } from './fixtures/schemaPieces';

/**
 * A list whose places differ in nothing but the template settles as the list that has one definition for all of them. The
 * model has no `watch`, so that list is the judge here.
 */

const f = { $ref: '#/$defs/F' };
const row = object({ v: number, f });
const shown = active('/s !== 99');
const TEMPLATES: Record<string, object> = {
  'a setting beside the reference to the row': {
    prefixItems: [{ $ref: '#/$defs/R', ...shown }],
  },
  'a setting beside the reference to the field': {
    prefixItems: [object({ v: number, f: { ...f, ...shown } })],
  },
  'a piece that brings the field': {
    prefixItems: [
      object({ v: number }, { allOf: [{ ...shown, properties: { f } }] }),
    ],
  },
  'the row written out': { prefixItems: [row, object({ v: number, f })] },
};
const PATHS = [
  '/a',
  '../v',
  '../../../a',
  '../../0/v',
  '../../1/v',
  '/rows/1/v',
  '/rows/2/none',
];
const DERIVED = ['/s + 1', '../v + 1', '/s + ../../../s', '/rows/1/v + 1'];
const HISTORIES: Record<string, readonly Input[]> = {
  removal: [{ remove: ['/rows', 0] }, { merge: { a: 5 } }],
  insertion: [
    { insert: ['/rows', 0, { v: 7 }] },
    { set: ['/rows/1/v', 9] },
    { merge: { a: 5 } },
  ],
  'removal and return': [
    { remove: ['/rows', 0] },
    { insert: ['/rows', 0, { v: 1, f: 21 }] },
    { merge: { a: 5, s: 4 } },
  ],
  'longer list': [
    { push: ['/rows', { v: 4, f: 24 }] },
    { remove: ['/rows', 1] },
    { set: ['/rows/0/v', 8] },
  ],
};

const read = (
  rows: object,
  watch: string[],
  derived: string,
  inputs: readonly Input[],
  more = {},
) => {
  const schema = {
    ...object({
      s: number,
      a: number,
      rows: list({ $ref: '#/$defs/R' }, rows),
      ...more,
    }),
    $defs: { R: row, F: { ...number, controls: { derived, watch } } },
  } as AuthoredSchema;
  const initial = {
    s: 3,
    a: 1,
    rows: [1, 2, 3].map((v) => ({ v, f: 20 + v })),
  };
  return replayInputs(schema, initial, inputs).outputs;
};

describe.each(Object.keys(HISTORIES))('after a %s', (history) => {
  const inputs = HISTORIES[history];
  it.each([...Object.keys(TEMPLATES), 'a second list of the rows'])(
    'a formula with a watch list settles alike beside %s',
    (template) => {
      const others =
        template in TEMPLATES ? {} : { o: list({ $ref: '#/$defs/R' }) };
      for (const derived of DERIVED)
        for (const path of PATHS)
          for (const watch of [[path], [path, '/a', path]])
            expect({
              derived,
              watch,
              outputs: read(
                TEMPLATES[template] ?? {},
                watch,
                derived,
                inputs,
                others,
              ),
            }).toEqual({
              derived,
              watch,
              outputs: read({}, watch, derived, inputs),
            });
    },
  );
});
