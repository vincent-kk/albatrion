import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { SetValueOption } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const number = { type: 'number' };
const active = (condition: string) => ({ controls: { active: condition } });

/** An object that recurs under a condition; one of its fields shows under another. */
const define = (next?: string) => ({
  type: 'object',
  properties: {
    g: number,
    x: number,
    y: { ...number, ...active('../g === 0') },
    ...(next && { n: { $ref: '#/$defs/' + next, ...active('../g === 1') } }),
  },
});

/** Write a record into a level that is closed, open it and close it again, and read the output after each input. */
function readOutputs($defs: object, more: object): string[] {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { s: number, p: { $ref: '#/$defs/D' }, ...more },
      $defs,
    } as AuthoredSchema,
    defaultValue: { s: 0, p: { g: 0 } } as never,
  });
  const outputs: string[] = [];
  const write = (path: string, value: unknown, option?: SetValueOption) => {
    root.find(path)!.setValue(value as never, option);
    outputs.push(JSON.stringify(root.outputValue));
  };
  const level = { extra: 5, y: 4, x: 3, g: 0 };
  write('/p', { g: 0, n: { ...level, n: level } });
  write('/p/g', 2);
  write('/p', { n: { x: 6 } }, SetValueOption.Merge);
  write('/p', { g: 1, n: { ...level, n: level } }, SetValueOption.Merge);
  write('/p/g', 0);
  write('/p/g', 1);
  return outputs;
}

it.each([
  ['nothing', {}],
  ['a condition', { t: { ...number, ...active('(/p/n) !== undefined') } }],
  [
    'a formula',
    {
      t: {
        ...number,
        controls: { derived: 'Object.keys((/p/n) ?? {}).length' },
      },
    },
  ],
])(
  'lists an undeclared key behind the fields of an object that has not opened, read whole by %s',
  (_, more) => {
    const outputs = readOutputs({ D: define('D') }, more);
    expect(outputs).toEqual(
      readOutputs(
        { D: define('D1'), D1: define('D2'), D2: define('D3'), D3: define() },
        more,
      ),
    );
    expect(outputs[0]).toContain(
      '"n":{"g":0,"x":3,"y":4,"n":{"g":0,"x":3,"y":4,"extra":5},"extra":5}',
    );
  },
);
