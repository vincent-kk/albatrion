/**
 * Forms written by hand for decided rules about undeclared keys, which the scenes do not read.
 * They come first in `answers.jsonl` under their names. Every step must be an input the model accepts.
 */

const number = { type: 'number' };
const fields = (...names) => Object.fromEntries(names.map((name) => [name, number]));
const list = (items) => ({ type: 'object', properties: { rows: { type: 'array', items } } });
const record = { type: 'object', properties: fields('a') };
/** `w` is a field only while `v` has no value, so a row that briefly reads no `v` would drop the key. */
const guarded = {
  type: 'object',
  properties: fields('m', 'v'),
  allOf: [{ controls: { active: './v === undefined' }, properties: fields('w') }],
};
const added = { m: 2, v: 2 };
const first = { m: 1, v: 1, w: 0 };
const second = { m: 3, v: 3, w: 7 };
const rowA = ['rows', 0, 'a'];

export const NAMED_FORMS = [
  // The keys of a value go with the value.
  {
    name: 'cleared-object-extras',
    schema: { type: 'object', properties: { o: record } },
    initial: { o: { a: 1, extra: 2 } },
    steps: [{ delete: ['o'] }, { set: [['o', 'a'], 5] }],
  },
  {
    name: 'cleared-row-extras',
    schema: list(record),
    initial: { rows: [{ a: 1, extra: 2 }] },
    steps: [{ delete: [['rows', 0]] }, { set: [rowA, 5] }],
  },
  {
    name: 'mismatched-row-extras',
    schema: list(record),
    initial: { rows: [{ a: 1, extra: 2 }] },
    steps: [{ set: [['rows', 0], 7] }, { set: [rowA, 5] }],
  },
  {
    name: 'object-list-object-extras',
    schema: { type: 'object', properties: { o: { type: ['object', 'array'], properties: fields('a'), items: number } } },
    initial: { o: { a: 1, extra: 2 } },
    steps: [{ merge: { o: [1] } }, { merge: { o: { a: 3 } } }],
  },
  // A child edit leaves them alone.
  {
    name: 'edited-row-extras',
    schema: list(record),
    initial: { rows: [{ a: 1, extra: 2 }] },
    steps: [{ delete: [rowA] }, { set: [rowA, 5] }],
  },
  // A moved row reads itself, past the previous length and across the end of a tuple too.
  {
    name: 'shifted-row-extras',
    schema: list(guarded),
    initial: { rows: [first, second] },
    steps: [{ insert: ['rows', 0, added] }, { insert: ['rows', 0] }, { push: ['rows', added] }, { remove: ['rows', 0] }, { remove: ['rows', 0] }],
  },
  {
    name: 'tuple-boundary-extras',
    schema: { type: 'object', properties: { rows: { type: 'array', prefixItems: [guarded, guarded] } } },
    initial: { rows: [first, second] },
    steps: [{ insert: ['rows', 0, added] }, { remove: ['rows', 0] }],
  },
];
