import { describe, expect, it } from 'vitest';

import {
  type ArrayNode,
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';

const number = { type: 'number' } as const;
/** `v` is a field only while `m` is 1. */
const record = {
  type: 'object',
  properties: { m: number },
  allOf: [{ controls: { active: './m === 1' }, properties: { v: number } }],
};
const list = { type: 'array', items: record };
/** `q` leaves the row through its own condition, or with the fragment that declares it. */
const hiding = (q: object) => ({
  type: 'object',
  properties: { k: number, q: { ...q, controls: { active: '../k === 1' } } },
});
const leaving = (q: object) => ({
  type: 'object',
  properties: { k: number },
  allOf: [{ controls: { active: './k === 1' }, properties: { q } }],
});
const before = { m: 1, v: 5 };
const written = { m: 1, v: 8, x: 2 };

/** Open `rows` with one row, write the row so that `q` goes away, and bring `q` back. */
function returnToRow(
  items: object,
  [former, next]: readonly [unknown, unknown],
  write: (form: FieldNode, row: object) => void,
): unknown {
  const form = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: { rows: { type: 'array', items } },
    } as AuthoredSchema,
    defaultValue: { rows: [{ k: 1, q: former }] },
  }) as FieldNode;
  mountFieldNode(form);
  write(form, { k: 0, q: next });
  expect(form.outputValue).toEqual({ rows: [{ k: 0 }] });
  form.find('/rows/0/k')!.setValue(1);
  return form.outputValue;
}

/**
 * The model takes no input that writes a row in place. It answers the same for an object field written as a whole
 * (`object-overwritten-as-its-list-hides`), and a list written as it goes away keeps what was written.
 */
describe('a row written in place keeps what it wrote to a field that goes away', () => {
  describe.each([
    [
      'update',
      (form: FieldNode, row: object): void =>
        void (form.find('/rows') as ArrayNode).update(0, row),
    ],
    [
      'setValue of the row',
      (form: FieldNode, row: object): void =>
        form.find('/rows/0')!.setValue(row),
    ],
  ] as const)('%s', (_write, write) => {
    it.each([
      ['a list its own condition hides', hiding(list), [before], [written]],
      ['a list its fragment takes away', leaving(list), [before], [written]],
      ['an object its own condition hides', hiding(record), before, written],
      ['an object its fragment takes away', leaving(record), before, written],
    ] as const)('%s', (_title, items, former, next) => {
      expect(returnToRow(items, [former, next], write)).toEqual({
        rows: [{ k: 1, q: next }],
      });
    });
  });
});
