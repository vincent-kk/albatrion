import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';

import { active, number, object } from './fixtures/schemaPieces';

const text = { type: 'string' };
const kept = { options: { omitEmpty: false } };
const piece = (condition: string, v: object) => ({
  ...active(condition),
  properties: { o: object({ v }) },
});

/** A piece shows `/o/v` with one setting for empty values, and another one, or none, takes its place once `/on` is 1. */
it.each<[title: string, value: unknown, pieces: object[], after: object]>([
  ['an empty text leaves', '', [piece('/on !== 1', { ...text, ...kept })], {}],
  [
    'an empty text goes on where empty values are left out',
    '',
    [piece('/on !== 1', { ...text, ...kept }), piece('/on === 1', text)],
    {},
  ],
  [
    'an empty text goes on where empty values are kept',
    '',
    [piece('/on !== 1', text), piece('/on === 1', { ...text, ...kept })],
    { v: '' },
  ],
  [
    'an empty text turns into a number',
    '',
    [piece('/on !== 1', { ...text, ...kept }), piece('/on === 1', number)],
    {},
  ],
  [
    'an empty list leaves',
    [],
    [piece('/on !== 1', { type: 'array', items: number, ...kept })],
    {},
  ],
  [
    'an empty object leaves',
    {},
    [piece('/on !== 1', { type: 'object', ...kept })],
    {},
  ],
])(
  'gives a handler and a formula the form as it shows once %s',
  (_, value, pieces, after) => {
    const given: unknown[] = [];
    const s = {
      ...number,
      controls: {
        inject: (_value: unknown, { rootValue }: { rootValue: unknown }) =>
          void given.push(structuredClone(rootValue)),
      },
    };
    const seen = { ...text, controls: { derived: 'JSON.stringify(/o)' } };
    const root = nodeFromJSONSchema({
      jsonSchema: object(
        { on: number, s, o: { type: 'object' }, a: number, seen },
        { allOf: pieces },
      ) as Parameters<typeof nodeFromJSONSchema>[0]['jsonSchema'],
      defaultValue: { on: 0, o: { a: 1, v: value } },
    }) as unknown as FieldNode;
    root.setValue({ on: 1 }, SetValueOption.Merge);
    const shown = root.outputValue as { o: object };
    expect(shown.o).toEqual({ a: 1, ...after });
    expect(root.find('/seen')!.value).toBe(JSON.stringify(shown.o));
    given.length = 0;
    root.setValue({ s: 1 }, SetValueOption.Merge);
    expect(given).toEqual([{ ...shown, s: 1 }]);
  },
);
