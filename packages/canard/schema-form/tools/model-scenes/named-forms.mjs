/**
 * Forms written by hand for decided rules that the scenes do not read and the random forms rarely or never reach:
 * undeclared keys, rows that arrive with values, and the key of a discriminator.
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
/** Row whose `v` is a field while `k` is 1, and an undeclared key otherwise. */
const keyed = {
  type: 'object',
  properties: fields('k'),
  allOf: [{ controls: { active: './k === 1' }, properties: fields('v') }],
};
/** Row whose `v` is a field while `k` has no value. */
const unkeyed = { ...keyed, allOf: [{ controls: { active: './k === undefined' }, properties: fields('v') }] };
/** List `c` whose rows are numbers while `on` is 2 and objects while it is 3. */
const rowTypes = {
  type: 'object',
  properties: fields('on'),
  allOf: [
    { controls: { active: '/on === 2' }, properties: { c: { type: 'array', items: number } } },
    {
      controls: { active: '/on === 3' },
      properties: {
        c: {
          type: 'array',
          items: {
            type: 'object',
            properties: fields('p'),
            allOf: [{ controls: { active: './p === 5' }, properties: { v: { ...number, default: 8 } } }],
          },
        },
      },
    },
  ],
};
/** Object whose branch is chosen by `kind`, which only the branches declare. */
const tagged = (type, one, other) => ({
  type: 'object',
  properties: {
    c: {
      type: 'object',
      properties: {},
      controls: { discriminator: 'kind' },
      oneOf: [
        { properties: { kind: { type, const: one }, p: number } },
        { properties: { kind: { type, const: other }, q: { ...number, default: 4 } } },
      ],
    },
  },
});
/** Object whose `f` hides on its own condition. */
const gatedRecord = { type: 'object', properties: { c: number, f: { ...number, controls: { active: '/g === 1' } } } };
/** Object whose `v` only a fragment declares, until `g` is 1. */
const closingRecord = {
  type: 'object',
  properties: fields('c'),
  allOf: [{ controls: { active: '/g !== 1' }, properties: fields('v') }],
};
/** Form whose `p` is a number while `h` is 1 and an object otherwise. */
const numberThenObject = {
  type: 'object',
  properties: fields('g', 'h'),
  allOf: [
    { controls: { active: '/h !== 1' }, properties: { p: gatedRecord } },
    { controls: { active: '/h === 1' }, properties: fields('p') },
  ],
};
/** Form whose `p` is a terminal while `m` is 1. */
const closing = {
  type: 'object',
  properties: { m: number, g: number, p: { type: 'object', properties: { s: { ...gatedRecord, default: {} } } } },
  allOf: [{ controls: { active: '/m === 1' }, properties: { p: { options: { terminal: true } } } }],
};
/** Row with a field `f` and a fragment that declares `v`, both while `on` is 1. */
const shown = {
  type: 'object',
  properties: { p: number, f: { ...number, controls: { active: '/on === 1' } } },
  allOf: [{ controls: { active: '/on === 1' }, properties: fields('v') }],
};
/** Form whose `d` is `arriving` while `on` is 1 and `former` while it is 2. */
const replaced = (arriving, former = number) => ({
  type: 'object',
  properties: fields('on'),
  allOf: [
    { controls: { active: '/on === 1' }, properties: { d: arriving } },
    { controls: { active: '/on === 2' }, properties: { d: former } },
  ],
});
const tag = (value) => ({ set: [['c', 'kind'], value] });
const added = { m: 2, v: 2 };
const first = { m: 1, v: 1, w: 0 };
const second = { m: 3, v: 3, w: 7 };
const rowA = ['rows', 0, 'a'];

const condition = (active, properties = {}) => ({
  type: 'object',
  properties: { ...properties, shown: { ...number, default: 7, controls: { active } } },
});
const rows = { type: 'array', items: number };
const lookup = { o: { type: 'object', properties: fields('a', 'b') }, k: { type: 'string' } };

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
  // A formula reads what a condition reads at a name without a field, and runs again when that value changes.
  {
    name: 'formula-reads-undeclared-key',
    schema: {
      type: 'object',
      properties: { q: { ...number, controls: { active: '../m === 1' } }, d: { ...number, controls: { derived: '../m + 1' } } },
    },
    initial: { m: 1, q: 5 },
    steps: [{ merge: { m: 4 } }, { merge: { m: 1 } }],
  },
  {
    name: 'formula-reads-hidden-place',
    schema: {
      type: 'object',
      properties: {
        on: number,
        p: { ...number, controls: { active: '../on === 1' } },
        q: { ...number, controls: { active: '../p === 3' } },
        d: { ...number, controls: { derived: '../p + 1' } },
      },
    },
    initial: { on: 0, q: 5 },
    steps: [{ merge: { p: 3 } }, { set: ['on', 1] }, { set: ['p', 6] }],
  },
  {
    name: 'formula-declares-its-source',
    schema: {
      type: 'object',
      properties: { d: { ...number, controls: { derived: '../m + 1' } } },
      allOf: [{ controls: { active: '/d === 2' }, properties: { m: number } }],
    },
    initial: { m: 1 },
    steps: [{ set: ['m', 1] }, { set: ['m', 4] }],
  },
  // A field with its own condition keeps a value it got while hidden; a field only a fragment declares does not.
  {
    name: 'own-condition-keeps-supplied-value',
    schema: {
      type: 'object',
      properties: {
        on: number,
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              sub: {
                type: 'array',
                items: { type: 'object', properties: { k: number, v: { ...number, controls: { active: '../k === 1' } } } },
                controls: { active: '/on === 1' },
              },
            },
          },
        },
      },
    },
    initial: { on: 0, rows: [{ sub: [{ k: 1, v: 4 }] }] },
    steps: [{ set: ['on', 1] }, { push: ['rows', { sub: [{ k: 1, v: 6 }] }] }, { push: ['rows', { sub: [{ k: 2, v: 7 }] }] }],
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
  {
    name: 'tuple-boundary-other-fields',
    schema: {
      type: 'object',
      properties: { rows: { type: 'array', prefixItems: [record], items: { type: 'object', properties: fields('a', 'b') } } },
    },
    initial: { rows: [{ a: 1, b: 7, extra: 5 }] },
    steps: [{ insert: ['rows', 0, { a: 0 }] }, { remove: ['rows', 0] }],
  },
  // A moved row is read through what its new place declared before.
  {
    name: 'shifted-row-former-place',
    schema: {
      type: 'object',
      properties: {
        mode: number,
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: { name: { type: 'string' }, age: number },
            allOf: [{ controls: { active: './name === undefined' }, properties: { name: { controls: { active: '/mode !== 1' } } } }],
          },
        },
      },
    },
    initial: { mode: 1, rows: [{ age: 1 }, { name: 'b', age: 3 }, { age: 5 }] },
    steps: [{ insert: ['rows', 0] }],
  },
  // A row that arrives with values keeps those of the fields its own data opens.
  {
    name: 'conditional-list-new-row',
    schema: { type: 'object', properties: { on: number, rows: { type: 'array', items: keyed, controls: { active: '/on === 1' } } } },
    initial: { on: 1, rows: [] },
    steps: [{ push: ['rows', { k: 1, v: 4 }] }, { push: ['rows', { k: 2, v: 5 }] }, { set: [['rows', 1, 'k'], 1] }],
  },
  {
    name: 'conditional-inner-list-new-row',
    schema: {
      type: 'object',
      properties: {
        on: number,
        rows: {
          type: 'array',
          items: { type: 'object', properties: { sub: { type: 'array', items: keyed, controls: { active: '/on === 1' } } } },
        },
      },
    },
    initial: { on: 1, rows: [] },
    steps: [{ push: ['rows', { sub: [{ k: 1, v: 4 }] }] }, { set: ['on', 0] }, { set: ['on', 1] }],
  },
  // So does a row below it, also when the new row itself has fragments.
  {
    name: 'conditional-row-with-fragment',
    schema: {
      type: 'object',
      properties: {
        on: number,
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              m: number,
              sub: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    o: { type: 'object', properties: { m: number }, allOf: [{ controls: { active: './m === 2' }, properties: { w: number } }] },
                  },
                },
                controls: { active: '../m === 1' },
              },
            },
            allOf: [{ properties: { z: number } }],
          },
          controls: { active: '/on === 1' },
        },
      },
    },
    initial: { on: 1, rows: [] },
    steps: [{ push: ['rows', { m: 1, sub: [{ o: { w: 1, m: 2 } }] }] }, { push: ['rows', { m: 0, sub: [{ o: { w: 3, m: 2 } }] }] }, { set: [['rows', 1, 'm'], 1] }],
  },
  // An object loaded hidden keeps the values of its fragments.
  {
    name: 'hidden-object-fragment',
    schema: { type: 'object', properties: { on: number, c: { ...keyed, controls: { active: '/on === 1' } } } },
    initial: { on: 0, c: { k: 1, v: 5 } },
    steps: [{ set: ['on', 1] }, { set: [['c', 'k'], 2] }, { set: [['c', 'k'], 1] }],
  },
  // A key that chooses no branch has no declared type, so it keeps the value as it was given.
  {
    name: 'number-tag-without-branch',
    schema: tagged('number', 1, 2),
    initial: { c: { kind: '?', p: 3 } },
    steps: [tag(5), tag(true), tag(1), tag('x'), tag(2), { delete: [['c', 'kind']] }],
  },
  {
    name: 'string-tag-without-branch',
    schema: tagged('string', 'a', 'b'),
    initial: { c: { kind: 5, p: 3 } },
    steps: [tag('?'), tag(false), tag('a'), tag(null), tag('b')],
  },
  // A write that reads the same as the field from another source replaces the source.
  {
    name: 'same-reading-other-source',
    schema: {
      type: 'object',
      properties: { on: number, s: { type: ['number', 'string'] } },
      allOf: [{ controls: { active: './on !== 1' }, properties: { s: number } }],
    },
    initial: { on: 0, s: '1' },
    steps: [{ set: ['s', 1] }, { set: ['on', 1] }, { set: ['on', 0] }, { set: ['s', '1'] }, { set: ['on', 1] }],
  },
  // Rows written by the input that also takes the list away are new fields that never showed; only their places return.
  {
    name: 'list-written-while-type-leaves',
    schema: {
      type: 'object',
      properties: { on: number },
      allOf: [
        { controls: { active: '/on === 1' }, properties: { c: number } },
        { controls: { active: '/on === 2' }, properties: { c: { type: 'array', items: number } } },
      ],
    },
    initial: { on: 2 },
    steps: [{ overwrite: { on: 1, c: [0] } }, { set: ['on', 2] }],
  },
  // An array holds the values at positions no applied declaration offers, and a field that appears there starts anew.
  {
    name: 'items-in-a-fragment',
    schema: {
      type: 'object',
      properties: { on: number, l: { type: 'array' } },
      allOf: [{ controls: { active: './on === 1' }, properties: { l: { type: 'array', items: { ...number, default: 3 } } } }],
    },
    initial: { on: 0, l: [1, 2] },
    steps: [{ push: ['l', 7] }, { set: ['on', 1] }, { set: ['on', 0] }, { push: ['l', 8] }, { set: ['on', 1] }],
  },
  // A key no fragment in effect declares stays with the object, also in a list that a new row brings.
  {
    name: 'key-in-a-list-of-a-new-row',
    schema: {
      type: 'object',
      properties: {
        on: number,
        r: {
          type: 'array',
          items: {
            type: 'object',
            properties: { k: number },
            allOf: [
              {
                controls: { active: './k === 0' },
                properties: {
                  l: { type: 'array', items: { type: 'object', properties: { p: number }, allOf: [{ controls: { active: '/on === 2' }, properties: { v: number } }] } },
                },
              },
            ],
          },
        },
      },
    },
    initial: { r: [] },
    steps: [{ push: ['r', { k: 0, l: [{ p: 1, v: 6 }] }] }, { set: ['on', 2] }],
  },
  // The engine still refuses these two; they judge it as soon as it serves them.
  // An option that a fragment turns on or off changes what a handler, and what a condition at a position, reads.
  {
    name: 'handler-reads-conditional-omit-empty',
    schema: {
      type: 'object',
      properties: { on: number, s: { type: 'string' }, z: number },
      allOf: [{ controls: { active: './on === 1' }, properties: { s: { options: { omitEmpty: false } } } }],
    },
    inject: { '#/properties/s': [{ when: '', write: { '../z': 5 } }] },
    initial: { on: 0, s: '', z: 3 },
    steps: [{ set: ['on', 1] }, { set: ['on', 0] }],
  },
  {
    name: 'position-read-of-conditional-trim',
    schema: {
      type: 'object',
      properties: {
        on: number,
        l: { type: 'array', items: { type: 'string' } },
        z: { ...number, default: 1, controls: { active: "../l/1 === ''" } },
      },
      allOf: [{ controls: { active: './on === 1' }, properties: { l: { options: { omitTrailingEmpty: true } } } }],
    },
    initial: { on: 0, l: ['a', ''] },
    steps: [{ set: ['on', 1] }, { set: ['on', 0] }],
  },
  // The parent object made to hold the default of a child is not protected, so the list appears without a value.
  {
    name: 'late-list-of-default-rows',
    schema: {
      type: 'object',
      properties: {
        r: {
          type: 'array',
          items: {
            type: 'object',
            properties: { k: { ...number, default: 1 } },
            allOf: [
              {
                controls: { active: './k === 1' },
                properties: { l: { type: 'array', items: { type: 'object', properties: { k: { ...number, default: 1 } } } } },
              },
            ],
          },
        },
      },
    },
    initial: { r: [{ l: [{}] }] },
    steps: [{ set: [['r', 0, 'k'], 2] }, { set: [['r', 0, 'k'], 1] }],
  },
  // Two fragments declare the list of an inner row; a row put in front must not cost the key `v` of its last row.
  {
    name: 'moved-row-with-list-of-two-fragments',
    schema: {
      type: 'object',
      properties: {
        r: {
          type: 'array',
          items: {
            type: 'object',
            properties: { k: number },
            allOf: [
              {
                controls: { active: './k === 1' },
                properties: {
                  l: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: { k: number },
                      allOf: [
                        { controls: { active: './k === 1' }, properties: { l: { type: 'array', items: keyed } } },
                        { controls: { active: './k === undefined' }, properties: { l: { type: 'array', items: unkeyed } } },
                      ],
                    },
                  },
                },
              },
            ],
          },
        },
      },
    },
    initial: { r: [{ k: 1, l: [{ k: 1, l: [{ k: 2, v: 5 }] }] }] },
    steps: [{ insert: ['r', 0, { k: 3 }] }],
  },
  // The row was null, so its condition reads what the input wrote there.
  {
    name: 'object-over-null-row',
    schema: {
      type: 'object',
      properties: {
        r: {
          type: 'array',
          items: {
            type: ['object', 'null'],
            properties: { k: number },
            allOf: [{ controls: { active: './k === 1' }, properties: { v: { ...number, default: 8 } } }],
          },
        },
      },
    },
    initial: { r: [{ k: 0 }, null] },
    steps: [{ set: ['r', [{ k: 1 }, { k: 1, v: 4 }]] }],
  },
  // Two fragments declare the list with rows of different types; the row is read by the type that applies, whichever comes first.
  { name: 'loaded-list-of-later-row-type', schema: rowTypes, initial: { on: 3, c: [{ p: 5, q: 3, v: 4 }] }, steps: [{ push: ['c', { p: 5, v: 6 }] }] },
  // No condition reads the new rows while the list shows numbers, so their `v` is a key when the rows appear.
  {
    name: 'overwritten-list-of-other-row-type',
    schema: rowTypes,
    initial: { on: 2, c: [1] },
    steps: [{ overwrite: { on: 3, c: [{ p: 5, q: 3, v: 4 }] } }],
  },
  {
    name: 'appearing-list-of-later-row-type',
    schema: rowTypes,
    initial: {},
    steps: [{ overwrite: { on: 3, c: [{ p: 5, q: 3, v: 4 }] } }],
  },
  // The row stays and shows the type of the second fragment, so it takes the new value.
  {
    name: 'written-row-of-later-type',
    schema: {
      type: 'object',
      properties: { on: number, b: { type: 'array', items: { ...rowTypes, properties: {} } } },
    },
    initial: { on: 3, b: [{ c: [{ p: 1 }] }] },
    steps: [{ merge: { b: [{ c: [{ p: 5, v: 4 }] }] } }],
  },
  // The row moves to a place without the list; its undeclared key `o` moves with it.
  {
    name: 'removed-row-before-list-of-fragment',
    schema: {
      type: 'object',
      properties: {
        on: number,
        r: {
          type: 'array',
          items: {
            type: 'object',
            properties: { k: number },
            allOf: [
              {
                controls: { active: '/on !== 1' },
                properties: {
                  l: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: { k: number },
                      allOf: [{ controls: { active: './k === undefined' }, properties: { o: number } }],
                    },
                  },
                },
              },
            ],
          },
        },
      },
    },
    initial: { r: [{ k: 1 }, { l: [{ k: 0, o: 6 }] }] },
    steps: [{ remove: ['r', 0] }],
  },
  // The object leaves with the input that writes a list over it. The rows of the list that appears later have no value.
  {
    name: 'list-over-leaving-object',
    schema: {
      type: 'object',
      properties: { on: number },
      allOf: [
        { controls: { active: '/on === 2' }, properties: { c: { type: 'object', properties: fields('p') } } },
        { controls: { active: '/on === 3' }, properties: { c: { type: 'array', items: number } } },
      ],
    },
    initial: { on: 2, c: { p: 1 } },
    steps: [{ overwrite: { c: [4] } }, { set: ['on', 3] }],
  },
  // `v` was hidden by its own condition. At the new place it is a field from the start, so `w` is a key there.
  {
    name: 'moved-row-with-hidden-original',
    schema: {
      type: 'object',
      properties: {
        on: number,
        rows: {
          type: 'array',
          prefixItems: [{ type: 'object', properties: { v: { ...number, controls: { active: '/on === 1' } } } }],
          items: {
            type: 'object',
            properties: fields('v'),
            allOf: [{ controls: { active: './v === undefined' }, properties: fields('w') }],
          },
        },
      },
    },
    initial: { rows: [{ v: 1, w: 7 }] },
    steps: [{ insert: ['rows', 0, {}] }],
  },
  // Two declarations without a type in common leave the field without a value, in either order and below a shared parent.
  {
    name: 'types-without-common-one',
    schema: {
      type: 'object',
      properties: { a: number, b: number, q: { ...number, controls: { active: '../s/x === undefined' } } },
      allOf: [
        { controls: { active: '/a === 1' }, properties: { s: { type: 'object', properties: { x: { type: 'string' } } } } },
        { controls: { active: '/b === 1' }, properties: { s: { type: 'object', properties: { x: number } } } },
      ],
    },
    initial: { a: 1, b: 1, s: { x: 7 }, q: 5 },
    steps: [{ set: ['b', 0] }, { merge: { b: 1, s: { x: 8 } } }, { set: ['a', 0] }],
  },
  {
    name: 'object-and-list-together',
    schema: {
      type: 'object',
      properties: { on: number },
      allOf: [
        { controls: { active: '/on !== 5' }, properties: { s: { type: 'object', properties: fields('x') } } },
        { controls: { active: '/on === 1' }, properties: { s: { type: 'array', items: number } } },
      ],
    },
    initial: { on: 1, s: { x: 1, y: 2 } },
    steps: [{ set: ['on', 0] }, { set: ['on', 1] }],
  },
  // A default that the field cannot read is none: not stored, and not there when the types read it later.
  {
    name: 'unreadable-default',
    schema: {
      type: 'object',
      properties: { on: number, w: { ...number, default: 'x' }, q: { ...number, controls: { active: '../w === undefined' } } },
      allOf: [
        { controls: { active: '/on !== 9' }, properties: { s: { ...number, default: 7 } } },
        { controls: { active: '/on === 1' }, properties: { s: { type: 'string' } } },
      ],
    },
    initial: { on: 1, q: 5 },
    steps: [{ set: ['on', 0] }, { set: ['on', 9] }, { set: ['on', 0] }],
  },
  // The object comes second, and the input that ends the conflict also writes its child.
  {
    name: 'written-as-conflict-ends',
    schema: {
      type: 'object',
      properties: { on: number },
      allOf: [
        { controls: { active: '/on === 2' }, properties: { s: { type: 'string' } } },
        {
          controls: { active: '/on !== 1' },
          properties: {
            s: { type: 'object', properties: { x: number }, allOf: [{ controls: { active: './x !== 1' }, properties: { v: number } }] },
          },
        },
      ],
    },
    initial: { on: 2, s: { x: 1, v: 5 } },
    steps: [{ merge: { on: 3, s: { x: 2 } } }],
  },
  // A merge names one key of an object that a number hides. The field `x` keeps its value, whether or not the merge ends the conflict.
  {
    name: 'merge-ends-conflict',
    schema: {
      type: 'object',
      properties: { on: number },
      allOf: [
        { controls: { active: '/on !== 3' }, properties: { s: number } },
        { controls: { active: '/on !== 1' }, properties: { s: { type: 'object', properties: fields('x') } } },
      ],
    },
    initial: { on: 2, s: { x: 2, y: 6 } },
    steps: [{ merge: { on: 3, s: { y: 7 } } }, { set: ['on', 1] }, { merge: { on: 3, s: { z: 8 } } }],
  },
  // The list arrives as the field appears in conflict, and shows its rows when the conflict ends.
  {
    name: 'list-arrives-in-conflict',
    schema: {
      type: 'object',
      properties: { on: number },
      allOf: [
        { controls: { active: '/on === 2' }, properties: { s: { type: 'object', properties: fields('x') } } },
        { controls: { active: '/on !== 1' }, properties: { s: { type: 'array', items: number } } },
      ],
    },
    initial: { on: 0 },
    steps: [{ set: ['on', 1] }, { overwrite: { on: 2, s: [3] } }, { set: ['on', 3] }],
  },
  // The key `v` came with the row. The condition reads it until the field of the new place takes the name.
  {
    name: 'moved-row-with-key-of-field',
    schema: {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          prefixItems: [{ type: 'object', properties: {} }],
          items: {
            type: 'object',
            properties: fields('v'),
            allOf: [{ controls: { active: './v === 1' }, properties: fields('w') }],
          },
        },
      },
    },
    initial: { rows: [{ v: 1, w: 7 }] },
    steps: [{ insert: ['rows', 0, {}] }],
  },
  // `d` returns with the default `p` had before. The second write leaves `d` out, so nothing of it stays.
  {
    name: 'returning-default-then-cleared',
    schema: {
      type: 'object',
      properties: { on: number },
      allOf: [{ controls: { active: '/on === 1' }, properties: { d: { type: 'object', properties: { p: { ...number, default: 9 } } } } }],
    },
    initial: { on: 1 },
    steps: [{ set: ['on', 3] }, { overwrite: { on: 1 } }, { overwrite: { on: 1 } }],
  },
  // The list leaves with the input that writes it. The declaration that brings its rows later finds no value in them.
  {
    name: 'rows-declared-after-leaving',
    schema: {
      type: 'object',
      properties: { on: number },
      allOf: [
        { controls: { active: '/on !== 1' }, properties: { s: { type: 'array' } } },
        { controls: { active: '/on === 2' }, properties: { s: { type: 'array', items: { type: 'object', properties: fields('x') } } } },
      ],
    },
    initial: { on: 0, s: [] },
    steps: [{ overwrite: { on: 1, s: [{ x: 1 }] } }, { set: ['on', 2] }],
  },
  // The rows arrive as the conflict ends. `v` is a key of the row until its fragment applies, and then the field has no value.
  {
    name: 'rows-written-as-conflict-ends',
    schema: {
      type: 'object',
      properties: { on: number },
      allOf: [
        {
          controls: { active: '/on !== 1' },
          properties: {
            s: {
              type: 'array',
              items: { type: 'object', properties: fields('x'), allOf: [{ controls: { active: './x === 1' }, properties: fields('v') }] },
            },
          },
        },
        { controls: { active: '/on === 2' }, properties: { s: { type: 'array', items: { type: 'array', items: number } } } },
      ],
    },
    initial: { on: 2 },
    steps: [{ overwrite: { on: 3, s: [{ x: 1, v: 5 }] } }],
  },
  // An object that arrives where there was none keeps the value of a hidden field for it, instead of showing it as a key.
  {
    name: 'object-arrives-with-hidden-field',
    schema: { type: 'object', properties: { g: number, p: gatedRecord } },
    initial: {},
    steps: [{ merge: { p: { c: 1, f: 5, e: 2 } } }, { set: ['g', 1] }],
  },
  {
    name: 'object-over-null-with-hidden-field',
    schema: { type: 'object', properties: { g: number, p: { ...gatedRecord, type: ['object', 'null'] } } },
    initial: { p: null },
    steps: [{ merge: { p: { c: 1, f: 5 } } }, { set: ['g', 1] }],
  },
  // The input that brings the object selects the declarations that divide it, as a load of the same value does.
  {
    name: 'object-arrives-as-its-place-accepts-one',
    schema: numberThenObject,
    initial: { h: 1 },
    steps: [{ merge: { h: 0, p: { c: 1, f: 5 } } }, { set: ['g', 1] }],
  },
  {
    name: 'object-arrives-with-the-branch-it-selects',
    schema: {
      type: 'object',
      properties: {
        m: number,
        c: {
          type: 'object',
          properties: { kind: { type: 'string' } },
          controls: { discriminator: 'kind' },
          oneOf: [
            { properties: { kind: { type: 'string', const: 'a' }, b: { ...number, controls: { active: '/m === 1' } } } },
            { properties: { kind: { type: 'string', const: 'b' } } },
          ],
        },
      },
    },
    initial: {},
    steps: [{ merge: { c: { kind: 'a', b: 7 } } }, { set: ['m', 1] }],
  },
  // While the place declares a number there are no fields below it, so every name is a key.
  {
    name: 'object-written-to-a-place-of-a-number',
    schema: numberThenObject,
    initial: { h: 1 },
    steps: [{ merge: { p: { c: 1, f: 5 } } }, { set: ['h', 0] }, { set: ['g', 1] }],
  },
  // `v` was live before the input, so it takes its last value as it hides. Below `null` it was not, so the value is a key.
  {
    name: 'object-arrives-as-a-live-child-hides',
    schema: { type: 'object', properties: { g: number, p: closingRecord } },
    initial: {},
    steps: [{ merge: { g: 1, p: { c: 1, v: 4 } } }, { set: ['g', 0] }],
  },
  {
    name: 'object-over-null-as-its-fragment-ends',
    schema: { type: 'object', properties: { g: number, p: { ...closingRecord, type: ['object', 'null'] } } },
    initial: { p: null },
    steps: [{ merge: { g: 1, p: { c: 1, v: 4 } } }, { set: ['g', 0] }],
  },
  // The input hides the object it brings, so the declarations before the input divide it.
  {
    name: 'object-arrives-as-its-place-hides',
    schema: {
      type: 'object',
      properties: { g: number, p: { ...closingRecord, type: ['object', 'null'], controls: { active: '/g !== 1' } } },
    },
    initial: { p: null },
    steps: [{ merge: { g: 1, p: { c: 1, v: 4 } } }, { set: ['g', 0] }],
  },
  // The object was there, so a value written for a field that stays hidden is a key of the object.
  {
    name: 'object-present-with-hidden-field',
    schema: { type: 'object', properties: { g: number, p: gatedRecord } },
    initial: { p: { c: 1, f: 99 } },
    steps: [{ merge: { p: { f: 5 } } }, { set: ['g', 1] }],
  },
  // The object a conflict could not read is complete when the conflict ends.
  {
    name: 'object-written-in-conflict',
    schema: {
      type: 'object',
      properties: fields('on'),
      allOf: [
        { controls: { active: '/on !== 3' }, properties: fields('s') },
        { controls: { active: '/on !== 1' }, properties: { s: { type: 'object', properties: fields('x') } } },
      ],
    },
    initial: { on: 1 },
    steps: [{ overwrite: { on: 2, s: { x: 2, y: 6 } } }, { set: ['on', 3] }],
  },
  // Two writes of one wave to one object. The hidden `f` survives them only when the first does not delete the object.
  {
    name: 'object-deleted-and-written-in-one-wave',
    schema: { type: 'object', properties: { x: number, g: number, p: gatedRecord } },
    inject: { '#/properties/x': [{ when: 1, write: { '/p': { clear: 1 }, '../p': { give: { c: 1 } } } }] },
    initial: { x: 0, g: 0, p: { c: 3, f: 99 } },
    steps: [{ set: ['x', 1] }, { set: ['g', 1] }],
  },
  {
    name: 'object-written-in-one-wave',
    schema: { type: 'object', properties: { x: number, g: number, p: gatedRecord } },
    inject: { '#/properties/x': [{ when: 1, write: { '/p': { give: { c: 1 } } } }] },
    initial: { x: 0, g: 0, p: { c: 3, f: 99 } },
    steps: [{ set: ['x', 1] }, { set: ['g', 1] }],
  },
  // A child hidden when `p` closed returns only if its object was not replaced while `p` was a terminal.
  {
    name: 'terminal-reopened-after-its-object-was-replaced',
    schema: closing,
    initial: { m: 0, g: 0, p: { s: { c: 2, f: 99 } } },
    steps: [{ set: ['m', 1] }, { merge: { p: { s: 5 } } }, { set: ['m', 0] }, { set: ['g', 1] }],
  },
  {
    name: 'terminal-reopened-with-its-object',
    schema: closing,
    initial: { m: 0, g: 0, p: { s: { c: 2, f: 99 } } },
    steps: [{ set: ['m', 1] }, { set: ['m', 0] }, { set: ['g', 1] }],
  },
  // `a` and `x` appear, then their owners close and handlers write into them. Only the values that appeared are kept.
  {
    name: 'terminal-keeps-the-children-that-appeared',
    schema: {
      type: 'object',
      properties: {
        ...fields('g', 'mode', 'step'),
        box: { type: 'object', properties: { a: { ...number, controls: { active: '/g === 1' } } } },
        rows: { type: 'array', items: { type: 'object', properties: { x: { ...number, controls: { active: '/g === 1' } }, y: number } } },
      },
      allOf: [{ controls: { active: '/mode === 1' }, properties: { box: { options: { terminal: true } }, rows: { options: { terminal: true } } } }],
    },
    inject: {
      '#/properties/g': [{ when: 1, write: { '/mode': 1, '/step': 1 } }],
      '#/properties/step': [{ when: 1, write: { '/box/a': 999, '/rows': { give: [{ x: 999, y: 888 }, { y: 7 }] } } }],
    },
    initial: { g: 0, box: { a: 55 }, rows: [{ x: 77 }] },
    steps: [{ set: ['g', 1] }, { set: ['mode', 0] }],
  },
  // `q` reads `p`, which its fragment declares and hides in the same load.
  {
    name: 'condition-reads-place-hidden-by-its-fragment',
    schema: {
      type: 'object',
      properties: { g: number, q: { ...number, controls: { active: '/p === undefined' } } },
      allOf: [{ controls: { active: '/h !== 1' }, properties: { p: { type: 'object', controls: { active: '/g !== 1' } } } }],
    },
    initial: { g: 1, p: {} },
    steps: [],
  },
  // `null` is a value of `p`, so the default below it does not replace it.
  {
    name: 'null-written-as-parent-appears',
    schema: {
      type: 'object',
      properties: {
        g: number,
        p: {
          type: ['object', 'null'],
          controls: { active: '/g === 1' },
          properties: { s: { type: 'object', properties: { c: { ...number, default: 8 } } } },
        },
      },
    },
    initial: {},
    steps: [{ overwrite: { g: 1, p: null } }],
  },
  {
    name: 'null-kept-as-conflict-ends',
    schema: {
      type: 'object',
      properties: fields('h'),
      allOf: [
        {
          properties: {
            p: { type: ['object', 'null'], properties: { s: { type: 'object', properties: { c: { ...number, default: 8 } } } } },
          },
        },
        { controls: { active: '/h === 1' }, properties: fields('p') },
      ],
    },
    initial: { h: 1 },
    steps: [{ set: ['p', null] }, { set: ['h', 0] }],
  },
  // `v` is a key of the first row. It moves onto the place of the `null` row.
  {
    name: 'moved-row-onto-null-row',
    schema: list({
      type: ['object', 'null'],
      properties: fields('b'),
      allOf: [{ controls: { active: './b === undefined' }, properties: fields('v') }],
    }),
    initial: {},
    steps: [{ overwrite: { rows: [{ b: 1, v: 4 }, null] } }, { insert: ['rows', 0] }],
  },
  // The list is written by the input that turns the number `c` off, and read when `c` returns as a list.
  {
    name: 'list-over-leaving-number',
    schema: {
      type: 'object',
      properties: fields('on'),
      allOf: [
        { controls: { active: '/on === 1' }, properties: fields('c') },
        { controls: { active: '/on === 2' }, properties: { c: { type: 'array', items: number } } },
      ],
    },
    initial: { on: 1 },
    steps: [{ overwrite: { c: [4] } }, { set: ['on', 2] }],
  },
  // `z` was a field of the row when the list was written and hidden at once. The new row does not apply its fragment.
  {
    name: 'rows-written-as-their-list-hides',
    schema: {
      type: 'object',
      properties: {
        on: number,
        rows: {
          type: 'array',
          controls: { active: '/on === 1' },
          items: { type: 'object', allOf: [{ controls: { active: './m === 1' }, properties: { z: { type: 'object' } } }] },
        },
      },
    },
    initial: { on: 1, rows: [{ m: 1 }] },
    steps: [{ overwrite: { rows: [{ z: {} }] } }, { set: ['on', 1] }],
  },
  // `c` returns as a list, but holds the object written while it was one.
  {
    name: 'list-without-a-value-shows-a-row',
    schema: {
      type: 'object',
      properties: fields('on'),
      allOf: [
        { controls: { active: '/on === 1' }, properties: { c: { type: 'array', items: { type: 'object' } } } },
        { controls: { active: '/on === 2' }, properties: { c: { type: 'object', properties: fields('p') } } },
      ],
    },
    initial: { on: 2, c: [{}] },
    steps: [{ set: [['c', 'p'], 6] }, { set: ['on', 3] }, { set: ['on', 1] }],
  },
  // Null is the only type both declarations take, so an object is kept and not read, and `v` shows again with the object.
  {
    name: 'object-where-null-alone-is-common',
    schema: {
      type: 'object',
      properties: fields('a', 'b'),
      allOf: [
        { controls: { active: '/a === 1' }, properties: { p: { type: ['object', 'null'], properties: fields('v') } } },
        { controls: { active: '/b === 1' }, properties: { p: { type: ['array', 'null'], items: number } } },
      ],
    },
    initial: { a: 1, b: 0, p: { v: 3 } },
    steps: [{ set: ['b', 1] }, { merge: { p: { v: 7, z: 1 } } }, { set: ['b', 0] }, { merge: { b: 1, p: null } }],
  },
  {
    name: 'row-where-null-alone-is-common',
    schema: {
      type: 'object',
      properties: {
        ...fields('a', 'b'),
        list: {
          type: 'array',
          allOf: [
            { controls: { active: '../a === 1' }, items: { type: ['object', 'null'] } },
            { controls: { active: '../b === 1' }, items: { type: ['array', 'null'] } },
          ],
        },
      },
    },
    initial: { a: 1, b: 0, list: [{}] },
    steps: [{ set: ['b', 1] }, { set: ['a', 0] }],
  },
  // An object merged into a row that was null loses the value of a name that only a fragment declares.
  {
    name: 'object-merged-into-null-row',
    schema: {
      type: 'object',
      properties: {
        r: {
          type: 'array',
          items: {
            type: ['object', 'null'],
            properties: fields('x'),
            allOf: [{ controls: { active: './x !== 1' }, properties: fields('v') }],
          },
        },
      },
    },
    initial: { r: [null] },
    steps: [{ merge: { r: [{ x: 1, v: 5 }] } }],
  },
  // The row was null when its list was hidden, and the input that shows the list writes an object there.
  {
    name: 'object-in-place-of-a-hidden-null-row',
    schema: {
      type: 'object',
      properties: fields('on'),
      allOf: [
        {
          controls: { active: '/on !== 0' },
          properties: { s: { type: 'array', items: { type: ['object', 'null'], properties: fields('x') } } },
        },
      ],
    },
    initial: { on: 1, s: [null] },
    steps: [{ set: ['on', 0] }, { merge: { on: 1, s: [{ x: 3 }] } }],
  },
  // `s` is a number as soon as the form opens, so nothing lies below it and `q` stays hidden.
  {
    name: 'condition-reads-below-a-number-of-a-fragment',
    schema: {
      type: 'object',
      properties: { q: { ...number, default: 1, controls: { active: '/s/x === 1' } } },
      allOf: [{ controls: { active: '/on !== 3' }, properties: { s: number } }],
    },
    initial: { s: { x: 1 } },
    steps: [],
  },
  // The setting where a target is used wins over the one of the target.
  {
    name: 'output-setting-beside-a-reference',
    schema: {
      type: 'object',
      properties: {
        shown: { $ref: '#/$defs/hides', options: { omitEmpty: false } },
        hidden: { $ref: '#/$defs/shows', options: { omitEmpty: true } },
      },
      $defs: {
        hides: { type: 'string', options: { omitEmpty: true } },
        shows: { type: 'string', options: { omitEmpty: false } },
      },
    },
    initial: { shown: '', hidden: '' },
    steps: [],
  },
  // The list replaces a number, so the first wave reads no list there and has no row. `f` is a field of the row and keeps
  // what the input wrote; the fragment takes the name `v` a wave later and drops it. The same input again, and a row
  // pushed to the list, find the list in place.
  {
    name: 'rows-of-a-list-in-place-of-a-number',
    schema: replaced({ type: 'array', items: shown }),
    initial: { on: 2, d: 3 },
    steps: [
      { merge: { on: 1, d: [{ p: 5, f: 3, v: 4, x: 7 }] } },
      { merge: { on: 1, d: [{ p: 5, f: 3, v: 4, x: 7 }] } },
      { push: ['d', { p: 5, f: 3, v: 4, x: 7 }] },
    ],
  },
  // An object shows its fields without a value of its own, so its fragment applies in the first wave and `v` stays.
  {
    name: 'object-in-place-of-a-number',
    schema: replaced(shown),
    initial: { on: 2, d: 3 },
    steps: [{ merge: { on: 1, d: { p: 5, f: 3, v: 4, x: 7 } } }],
  },
  // The object replaces the number, and the list in it is read a wave later as well.
  {
    name: 'rows-in-an-object-in-place-of-a-number',
    schema: replaced({ type: 'object', properties: { k: { type: 'array', items: shown } } }),
    initial: { on: 2, d: 3 },
    steps: [{ overwrite: { on: 1, d: { k: [{ p: 5, f: 3, v: 4, x: 7 }] } } }],
  },
  // Nothing was declared at the place, and then a list of numbers was. Both let the first wave read the new list.
  {
    name: 'rows-of-a-list-in-place-of-a-list-or-nothing',
    schema: replaced({ type: 'array', items: shown }, { type: 'array', items: number }),
    initial: { on: 3 },
    steps: [
      { merge: { on: 1, d: [{ p: 5, f: 3, v: 4, x: 7 }] } },
      { merge: { on: 2, d: [3] } },
      { merge: { on: 1, d: [{ p: 5, f: 3, v: 4, x: 7 }] } },
    ],
  },
  // The fragment takes the name `p` while no `p` is read. The row appears a wave late, so `p` is dropped and stays empty.
  {
    name: 'row-that-declares-what-it-lacks-in-place-of-a-number',
    schema: replaced({
      type: 'array',
      items: { type: 'object', allOf: [{ controls: { active: './p === undefined' }, properties: fields('p') }] },
    }),
    initial: { on: 2, d: 3 },
    steps: [{ merge: { on: 1, d: [{ p: 5, v: 4 }] } }],
  },
  // `d` is an object by its declaration and holds a list, so it has no value and nothing lies below it.
  {
    name: 'rules-read-below-an-object-that-holds-a-list',
    schema: {
      type: 'object',
      properties: {
        d: { type: 'object', properties: fields('k') },
        q: { ...number, controls: { active: '/d/0 === 5' } },
        s: { ...number, controls: { derived: '/d/0' } },
      },
    },
    initial: { d: [5] },
    steps: [{ overwrite: { d: { k: 1 } } }, { overwrite: { d: [5] } }],
  },
  {
    name: 'rules-read-below-a-number-or-object-that-holds-a-list',
    schema: {
      type: 'object',
      properties: { on: number, q: { ...number, controls: { active: '/d/0 === undefined' } } },
      allOf: [
        { controls: { active: '/on === 1' }, properties: { d: { type: 'object', properties: fields('k') } } },
        { controls: { active: '/on === 2' }, properties: fields('d') },
      ],
    },
    initial: { on: 2, d: [3] },
    steps: [{ set: ['on', 1] }],
  },
  // The number takes the empty list whole, and the next input turns the place into a list and writes an object there.
  {
    name: 'object-in-place-of-a-list-a-number-held',
    schema: replaced({ type: 'array', items: number }),
    initial: {},
    steps: [{ merge: { on: 2, d: [] } }, { merge: { on: 1, d: {} } }],
  },
  // Rows were numbers, so the first wave reads no `p` in the new row: `v` is dropped, and `w` reads the form and stays.
  {
    name: 'object-row-in-place-of-number-rows',
    schema: replaced(
      {
        type: 'array',
        items: {
          type: 'object',
          properties: fields('p'),
          allOf: [
            { controls: { active: './p === 5' }, properties: fields('v') },
            { controls: { active: '/on === 1' }, properties: fields('w') },
          ],
        },
      },
      { type: 'array', items: number },
    ),
    initial: { on: 2, d: [] },
    steps: [{ merge: { on: 1, d: [{ p: 5, v: 4, w: 6 }] } }],
  },
  // The outer list stays, and the list in its row arrives where a number row was.
  {
    name: 'list-row-in-place-of-a-number-row',
    schema: replaced({ type: 'array', items: { type: 'array', items: shown } }, { type: 'array', items: number }),
    initial: { on: 2, d: [3] },
    steps: [{ merge: { on: 1, d: [[{ p: 5, f: 3, v: 4 }]] } }],
  },
  // The input writes a list to a number and hides it, and a formula shows the place as a list before the input settles.
  {
    name: 'list-written-as-a-number-leaves-and-returns-a-list',
    schema: {
      ...replaced({ type: 'array', items: number }),
      properties: { on: { ...number, controls: { derived: '../m + 1' } }, m: number },
    },
    initial: { m: 1 },
    steps: [{ overwrite: { m: 0, d: [3] } }],
  },
  // No declaration offers the row, so it belongs to the list, which takes what the number held.
  {
    name: 'undeclared-row-of-a-list-a-number-held',
    schema: replaced({ type: 'array' }),
    initial: { on: 2, d: [3] },
    steps: [{ merge: { on: 1 } }],
  },
  {
    name: 'undeclared-row-read-by-the-input-that-writes-it',
    schema: {
      type: 'object',
      properties: { d: { type: 'array' } },
      allOf: [{ controls: { active: '/d/0 === 5' }, properties: fields('o') }],
    },
    initial: {},
    steps: [{ merge: { d: [5], o: 6 } }],
  },
  // Another fragment, not applied, declares the rows as numbers. The key `p` of the row turns `f` on all the same.
  {
    name: 'row-condition-reads-a-key-beside-another-row-type',
    schema: {
      type: 'object',
      properties: fields('on'),
      allOf: [
        {
          properties: {
            d: {
              type: 'array',
              items: { type: 'object', properties: { f: { ...number, controls: { active: '../p === 5' } } } },
            },
          },
        },
        { controls: { active: '/on === 3' }, properties: { d: { type: 'array', items: number } } },
      ],
    },
    initial: { d: [{}] },
    steps: [{ merge: { d: [{ p: 5, f: 3 }] } }],
  },
  // `r` hides once `d` has a value. The row shows a wave after that, so its formula never reads the 4.
  {
    name: 'row-formula-reads-a-field-its-list-hides',
    schema: {
      ...replaced({ type: 'array', items: { type: 'object', properties: { t: { ...number, controls: { derived: '/r' } } } } }),
      properties: { on: number, r: { ...number, default: 4, controls: { active: '/d === undefined' } } },
    },
    initial: { on: 2 },
    steps: [{ merge: { on: 1, d: [{}] } }],
  },
  // The list shows without the value it was hidden with, but the formula of the row in it still asks for a value.
  {
    name: 'formula-in-rows-of-a-list-that-loses-its-value',
    schema: {
      type: 'object',
      properties: fields('on'),
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            d: {
              type: 'array',
              items: { type: 'object', properties: { u: { ...number, controls: { derived: '/on + 1' } } } },
              options: { omitEmpty: false },
            },
          },
        },
      ],
    },
    initial: { d: [{}] },
    steps: [{ merge: { on: 1 } }],
  },
  // The input reads the 3 as it was written, so the fields of `p` show a wave later, when `y` has its default.
  {
    name: 'object-given-a-number-where-nothing-was-declared',
    schema: {
      type: 'object',
      properties: fields('on'),
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            p: {
              type: 'object',
              allOf: [{ controls: { active: '/y !== 1' }, properties: { g: { ...number, default: 8 } } }],
            },
            y: { ...number, default: 1 },
          },
        },
      ],
    },
    initial: {},
    steps: [{ merge: { on: 1, p: 3 } }],
  },
  // The number held the list since an earlier input, so the conditions of its row read `t` as the row shows.
  {
    name: 'rows-of-a-list-another-type-held',
    schema: replaced({
      type: 'array',
      items: {
        type: 'object',
        properties: { g: { ...number, default: 3 } },
        allOf: [{ controls: { active: './t === 1' }, properties: { g: { ...number, default: 8 } } }],
      },
    }),
    initial: { on: 2, d: [{ t: 1 }] },
    steps: [{ merge: { on: 1 } }],
  },
  // The fragment applied to the row before the input that hides the list, so `v` is the field's and returns with it.
  {
    name: 'row-fragment-applied-as-its-list-hides',
    schema: {
      type: 'object',
      properties: fields('on'),
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            d: {
              type: 'array',
              items: {
                type: 'object',
                allOf: [{ controls: { active: './t === 1' }, properties: fields('v') }],
              },
            },
          },
        },
      ],
    },
    initial: { on: 1, d: [{ t: 1 }] },
    steps: [{ merge: { on: 2, d: [{ t: 1, v: 1 }] } }, { merge: { on: 1 } }],
  },
  // Until the row shows, `l` reads as absent, so its rows are fields for one step. The list keeps the 5 after that.
  {
    name: 'list-in-a-row-whose-fragment-declares-its-items',
    schema: replaced({
      type: 'array',
      items: {
        type: 'object',
        properties: { l: { type: 'array' } },
        allOf: [{ controls: { active: './l === undefined' }, properties: { l: { type: 'array', items: number } } }],
      },
    }),
    initial: { on: 2, d: 3 },
    steps: [{ merge: { on: 1, d: [{ l: [5] }] } }],
  },
  {
    name: 'length-equals',
    schema: condition('(../rows).length === 1', { rows }),
    initial: { rows: [1] },
    steps: [{ push: ['rows', 2] }],
  },
  {
    name: 'length-differs-unless-the-read-throws',
    schema: condition('(../rows).length !== 1', { rows }),
    initial: { rows: [1] },
    steps: [{ push: ['rows', 2] }, { delete: ['rows'] }],
  },
  {
    name: 'length-exceeds',
    schema: condition('(../rows).length > 1', { rows }),
    initial: { rows: [1, 2] },
    steps: [{ remove: ['rows', 0] }],
  },
  {
    name: 'text-includes',
    schema: condition("(../name).includes('x')", { name: { type: 'string' } }),
    initial: { name: 'box' },
    steps: [{ set: ['name', 'bag'] }, { delete: ['name'] }],
  },
  {
    name: 'lookup-equals',
    schema: condition('(../o)[../k] === 1', lookup),
    initial: { o: { a: 1, b: 2 }, k: 'a' },
    steps: [{ set: ['k', 'b'] }],
  },
  {
    name: 'lookup-differs-unless-the-read-throws',
    schema: condition('(../o)[../k] !== 1', lookup),
    initial: { o: { a: 1 }, k: 'a' },
    steps: [{ set: ['k', 'b'] }, { delete: ['o'] }],
  },
  {
    name: 'context-equals',
    schema: condition('(@).on === true'),
    context: { on: true },
    initial: {},
    steps: [{ context: { on: false } }, { context: { on: true } }],
  },
  {
    name: 'context-differs',
    schema: condition('(@).on !== false'),
    context: { on: false },
    initial: {},
    steps: [{ context: { on: true } }, { overwrite: {} }, { context: { on: false } }],
  },
  {
    name: 'both-conditions-hold',
    schema: condition('(@).on === true && (../rows).length > 1', { rows }),
    context: { on: true },
    initial: { rows: [1] },
    steps: [{ push: ['rows', 2] }, { context: { on: false } }],
  },
  {
    name: 'row-under-a-conflict-shows-again',
    schema: {
      type: 'object',
      properties: fields('m', 'n'),
      allOf: [
        {
          controls: { active: '/n !== 1' },
          properties: {
            s: {
              type: 'array',
              items: {
                type: 'object',
                properties: fields('x'),
                allOf: [{ controls: { active: './x !== 1' }, properties: fields('v') }],
              },
            },
          },
        },
        {
          controls: { active: '/m !== 1' },
          properties: { s: { type: 'object', properties: fields('x') } },
        },
      ],
    },
    initial: { s: [{ x: 1, v: 7 }] },
    steps: [{ set: ['m', 1] }],
  },
  {
    name: 'rows-written-as-their-list-conflicts',
    schema: {
      type: 'object',
      properties: {
        on: number,
        p: {
          type: 'array',
          items: {
            type: 'object',
            properties: {},
            allOf: [{ controls: { active: '/on === 1' }, properties: fields('v') }],
          },
        },
      },
      allOf: [{ controls: { active: '/on === 2' }, properties: fields('p') }],
    },
    initial: { on: 1, p: [{}] },
    steps: [{ merge: { on: 2, p: [{ v: 9 }] } }, { set: ['on', 1] }],
  },
  {
    name: 'rows-written-as-null-alone-stays-common',
    schema: {
      type: 'object',
      properties: {
        on: number,
        p: {
          type: ['array', 'null'],
          items: {
            type: 'object',
            properties: {},
            allOf: [{ controls: { active: '/on === 1' }, properties: fields('v') }],
          },
        },
      },
      allOf: [{ controls: { active: '/on === 2' }, properties: { p: { type: ['number', 'null'] } } }],
    },
    initial: { on: 1, p: [{}] },
    steps: [{ merge: { on: 2, p: [{ v: 9 }] } }, { set: ['on', 1] }],
  },
  {
    name: 'list-written-as-its-object-conflicts',
    schema: {
      type: 'object',
      properties: {
        on: number,
        p: {
          type: 'object',
          properties: {
            d: {
              type: 'array',
              items: {
                type: 'object',
                properties: {},
                allOf: [{ controls: { active: '/on === 1' }, properties: fields('v') }],
              },
            },
          },
        },
      },
      allOf: [{ controls: { active: '/on === 2' }, properties: fields('p') }],
    },
    initial: { on: 1, p: { d: [{}] } },
    steps: [{ merge: { on: 2, p: { d: [{ v: 9 }] } } }, { set: ['on', 1] }],
  },
  {
    name: 'object-overwritten-as-its-list-hides',
    schema: {
      type: 'object',
      properties: {
        c: {
          type: 'object',
          properties: {
            k: number,
            q: {
              type: 'array',
              items: {
                type: 'object',
                properties: fields('m'),
                allOf: [{ controls: { active: './m === 1' }, properties: fields('v') }],
              },
              controls: { active: '../k === 1' },
            },
          },
        },
      },
    },
    initial: { c: { k: 1, q: [{ m: 1, v: 5 }] } },
    steps: [{ overwrite: { c: { k: 0, q: [{ m: 1, v: 8, x: 2 }] } } }, { set: [['c', 'k'], 1] }],
  },
  {
    name: 'object-merged-as-its-list-leaves',
    schema: {
      type: 'object',
      properties: {
        c: {
          type: 'object',
          properties: fields('k'),
          allOf: [
            {
              controls: { active: './k === 1' },
              properties: {
                q: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: fields('m'),
                    allOf: [{ controls: { active: './m === 1' }, properties: fields('v') }],
                  },
                },
              },
            },
          ],
        },
      },
    },
    initial: { c: { k: 1, q: [{ m: 1, v: 5 }] } },
    steps: [{ merge: { c: { k: 0, q: [{ m: 1, v: 8, x: 2 }] } } }, { set: [['c', 'k'], 1] }],
  },
  {
    name: 'rows-written-as-only-their-declaration-leaves',
    schema: {
      type: 'object',
      properties: { l: { type: 'array' } },
      allOf: [
        {
          controls: { active: '/on !== 1' },
          properties: { l: { type: 'array', items: { type: 'object', properties: fields('h') } } },
        },
      ],
    },
    initial: {},
    steps: [{ overwrite: { on: 1, l: [{ h: 5, x: 1 }, null, {}, null] } }],
  },
  {
    name: 'list-in-a-rewritten-row-hides-until-a-default',
    schema: {
      type: 'object',
      properties: {
        r: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              k: { ...number, default: 1 },
              l: {
                type: 'array',
                items: {
                  type: 'object',
                  allOf: [{ controls: { active: '/on !== 1' }, properties: { l: { type: 'array' } } }],
                },
                controls: { active: '../k === 1' },
              },
            },
          },
        },
      },
    },
    initial: {},
    steps: [{ set: ['r', [{ l: [{}] }]] }, { merge: { r: [{ l: [{ l: [{}] }] }] } }],
  },
  {
    name: 'rows-added-as-their-list-leaves',
    schema: {
      type: 'object',
      properties: fields('on'),
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            d: {
              type: 'array',
              items: {
                type: 'object',
                properties: fields('t'),
                allOf: [{ controls: { active: './t === 1' }, properties: fields('v') }],
              },
            },
          },
        },
      ],
    },
    initial: { on: 1, d: [{ t: 1 }] },
    steps: [
      {
        merge: {
          on: 2,
          d: [
            { t: 1, v: 1 },
            { t: 1, v: 2 },
            { t: 2, v: 3 },
          ],
        },
      },
      { merge: { on: 1 } },
    ],
  },
  {
    name: 'undeclared-rows-written-as-their-object-leaves',
    schema: {
      type: 'object',
      properties: fields('on'),
      allOf: [
        { controls: { active: '/on === 1' }, properties: { p: { type: 'object', properties: fields('c') } } },
        { controls: { active: '/on === 2' }, properties: { p: { type: 'array' } } },
      ],
    },
    initial: { on: 1, p: { c: 1 } },
    steps: [{ merge: { on: 3, p: [{ v: 8 }] } }, { set: ['on', 2] }],
  },
  {
    name: 'object-written-over-null-as-it-leaves',
    schema: {
      type: 'object',
      properties: fields('on'),
      allOf: [
        { controls: { active: '/on === 2' }, properties: { p: { type: ['string', 'null'] } } },
        {
          controls: { active: '/on === 1' },
          properties: {
            p: {
              type: ['object', 'null'],
              properties: {},
              allOf: [{ controls: { active: '/on === 1' }, properties: fields('w') }],
            },
          },
        },
      ],
    },
    initial: { on: 1, p: null },
    steps: [{ merge: { on: 3, p: { w: 7 } } }, { set: ['on', 1] }],
  },
  {
    name: 'rows-wait-for-a-list-that-was-hidden',
    schema: {
      type: 'object',
      properties: {
        on: number,
        d: {
          type: 'array',
          items: {
            type: 'object',
            properties: {},
            allOf: [{ controls: { active: '/y !== 1' }, properties: { g: { ...number, default: 8 } } }],
          },
          controls: { active: '/on === 1' },
        },
      },
      allOf: [{ controls: { active: '/on === 1' }, properties: { y: { ...number, default: 1 } } }],
    },
    initial: { on: 0, d: [3] },
    steps: [{ set: ['on', 1] }],
  },
  {
    name: 'hidden-row-appears-with-its-fields',
    schema: {
      type: 'object',
      properties: {
        on: number,
        d: {
          type: 'array',
          items: {
            type: 'object',
            properties: {},
            allOf: [{ controls: { active: '/y !== 1' }, properties: { g: { ...number, default: 8 } } }],
            controls: { active: '/on === 1' },
          },
        },
      },
      allOf: [{ controls: { active: '/on === 1' }, properties: { y: { ...number, default: 1 } } }],
    },
    initial: { on: 0, d: [3] },
    steps: [{ set: ['on', 1] }],
  },
  {
    name: 'object-that-kept-a-number-while-hidden',
    schema: {
      type: 'object',
      properties: {
        on: number,
        p: {
          type: 'object',
          allOf: [{ controls: { active: '/y !== 1' }, properties: { g: { ...number, default: 8 } } }],
          controls: { active: '/on === 1' },
        },
        y: { ...number, default: 1, controls: { active: '/on === 1' } },
      },
    },
    initial: { on: 0, p: 3 },
    steps: [{ set: ['on', 1] }],
  },
  {
    name: 'object-in-place-of-a-shown-number',
    schema: {
      type: 'object',
      properties: fields('on'),
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            p: {
              type: 'object',
              allOf: [{ controls: { active: '/y !== 1' }, properties: { g: { ...number, default: 8 } } }],
            },
            y: { ...number, default: 1 },
          },
        },
        { controls: { active: '/on === 2' }, properties: fields('p') },
      ],
    },
    initial: { on: 2, p: 3 },
    steps: [{ set: ['on', 1] }],
  },
  {
    name: 'object-row-given-a-number',
    schema: {
      type: 'object',
      properties: fields('on'),
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            r: {
              type: 'array',
              items: {
                type: 'object',
                allOf: [{ controls: { active: '/y !== 1' }, properties: { g: { ...number, default: 8 } } }],
              },
            },
            y: { ...number, default: 1 },
          },
        },
      ],
    },
    initial: {},
    steps: [{ merge: { on: 1, r: [3] } }],
  },
  {
    name: 'nested-object-given-a-number-before-it-was-declared',
    schema: {
      type: 'object',
      properties: fields('on'),
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            p: {
              type: 'object',
              properties: {
                q: {
                  type: 'object',
                  allOf: [{ controls: { active: '/y !== 1' }, properties: { g: { ...number, default: 8 } } }],
                },
              },
            },
            y: { ...number, default: 1 },
          },
        },
      ],
    },
    initial: { on: 0, p: { q: 3 } },
    steps: [{ set: ['on', 1] }],
  },
  {
    name: 'rows-beyond-what-the-input-wrote',
    schema: {
      type: 'object',
      properties: {
        dial: number,
        pulse: { ...number, default: 1, controls: { active: '../dial === 1' } },
        pouch: {
          type: 'array',
          items: {
            type: 'object',
            properties: {},
            allOf: [
              { controls: { active: '/other !== 2' }, properties: { rest: { ...number, default: 17 } } },
            ],
          },
          controls: { active: '/pulse === 1' },
        },
      },
      allOf: [{ controls: { active: '/pulse === 1' }, properties: { other: { ...number, default: 2 } } }],
    },
    initial: { dial: 0, pouch: [3, 3] },
    steps: [{ merge: { dial: 1, pouch: [{}] } }],
  },
  {
    name: 'rows-of-a-list-that-had-no-type-in-common',
    schema: {
      type: 'object',
      properties: {
        dial: number,
        pouch: {
          type: 'array',
          items: {
            type: 'object',
            properties: {},
            allOf: [{ controls: { active: '/other !== 3' }, properties: { fee: { ...number, default: 7 } } }],
          },
        },
      },
      allOf: [
        { controls: { active: '/dial === 1' }, properties: { other: { ...number, default: 3 } } },
        { controls: { active: '/dial !== 1' }, properties: fields('pouch') },
      ],
    },
    initial: { dial: 0, pouch: [4] },
    steps: [{ set: ['dial', 1] }],
  },
  {
    name: 'condition-reads-below-a-field-only-null-fits',
    schema: {
      type: 'object',
      properties: { n: number, q: { ...number, controls: { active: '../s/x === 1' } } },
      allOf: [
        { controls: { active: '/n !== 1' }, properties: { s: { type: ['string', 'null'] } } },
        {
          controls: { active: '/n !== 1' },
          properties: { s: { type: ['object', 'null'], properties: fields('x') } },
        },
      ],
    },
    initial: { s: { x: 1 }, q: 9 },
    steps: [],
  },
];
