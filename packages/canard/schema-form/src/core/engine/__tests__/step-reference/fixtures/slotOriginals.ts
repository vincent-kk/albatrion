import type { ArrayEdit, Schema, Settlement, Write } from '../types';

/** A reset paired with a fresh load supplying the same original in its scope. */
type ScopedReset = Extract<Settlement, { kind: 'reset' }> & {
  /** Full input with the surrounding state and the expected original in scope. */
  twin: unknown;
  /** Literal reading required at the reset address in both loads. */
  value?: unknown;
  /** Constituent scopes to compare when the addressed node is virtual. */
  members?: readonly string[];
};

/** A write or edit with an optional immediate field reading. */
type ObservedEdit = (Write | ArrayEdit) & {
  /** Expected reading before any subsequent reset. */
  reading?: { path: string; value: unknown };
};

/** A history with explicit original data at each scoped load. */
export interface SlotHistory {
  /** Behavior pinned by the history. */
  title: string;
  /** Authored form for the history and its fresh loads. */
  schema: Schema;
  /** Original whole-form input. */
  initial: unknown;
  /** Public operations, in order. */
  steps: readonly (
    | ObservedEdit
    | ScopedReset
    | { kind: 'batch'; writes: readonly (ScopedReset | ObservedEdit)[] }
  )[];
}

const text = { type: 'string' } as const;
const number = { type: 'number', default: 7 } as const;
const list = { type: 'array', items: text } as const;
const namedZero = { type: 'object', properties: { '0': text } } as const;

/**
 * Declare two node types at the same address.
 * @param first - Declaration selected by k = a.
 * @param second - Declaration selected by k = b.
 * @returns Form with a stable discriminator and a replaceable field.
 */
function alternatives(first: Schema, second: Schema) {
  return {
    type: 'object',
    properties: { k: text },
    controls: { discriminator: 'k' },
    oneOf: [
      { properties: { k: { const: 'a' }, x: first } },
      { properties: { k: { const: 'b' }, x: second } },
    ],
  } as const satisfies Schema;
}

const gated = {
  ...alternatives(
    { ...list, controls: { active: '../on' } },
    { ...text, controls: { active: '../on' } },
  ),
  properties: { k: text, on: { type: 'boolean' } },
} as const;

const numericList = {
  type: 'object',
  properties: {
    numeric: { type: 'boolean' },
    x: {
      type: 'array',
      allOf: [
        { controls: { active: '../numeric' }, items: number },
        { controls: { active: '!../numeric' }, items: text },
      ],
    },
  },
} as const satisfies Schema;

const gatedList = {
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    x: { ...list, controls: { active: '../on' } },
  },
} as const satisfies Schema;

const nestedList = { type: 'object', properties: { tags: list } } as const;
/** A numeric original can be read through two different declarations. */
export const namedSlotSchema = alternatives(text, number);
const provisional = alternatives(list, text);

/** Shared histories let the reference and engine face the same inputs and original data. */
export const slotOriginals: readonly SlotHistory[] = [
  ...[undefined, { derived: '9' }].map((controls): SlotHistory => ({
    title: controls
      ? 'uses the selected default ahead of the formula on a rejected original'
      : 'uses the selected default on resetting a rejected original',
    schema: {
      type: 'object',
      properties: { k: text },
      controls: { discriminator: 'k' },
      oneOf: [
        { properties: { k: { const: 'a' }, v: text } },
        { properties: { k: { const: 'b' }, v: { ...number, controls } } },
      ],
    },
    initial: { k: 'a', v: 'abc' },
    steps: [
      { path: '/k', value: 'b' },
      { path: '/v', value: 12, reading: { path: '/v', value: 12 } },
      { kind: 'reset', path: '/v', twin: { k: 'b', v: 'abc' }, value: 7 },
    ],
  })),
  {
    title: 'loads a named original in both directions and at the root',
    schema: namedSlotSchema,
    initial: { k: 'a', x: '3' },
    steps: [
      { path: '/k', value: 'b', reading: { path: '/x', value: 7 } },
      {
        kind: 'batch',
        writes: [
          { path: '/k', value: 'a' },
          { path: '/k', value: 'b' },
          { kind: 'reset', path: '/x', twin: { k: 'b', x: '3' } },
        ],
      },
      { path: '/k', value: 'a' },
      { kind: 'reset', path: '/x', twin: { k: 'a', x: '3' } },
      { path: '/k', value: 'b' },
      { kind: 'reset', path: '', twin: { k: 'a', x: '3' } },
    ],
  },
  {
    title:
      'loads a named original after a different type enters from inactivity',
    schema: {
      ...alternatives(
        { ...text, controls: { active: '../on' } },
        { ...number, controls: { active: '../on' } },
      ),
      properties: { k: text, on: { type: 'boolean' } },
    },
    initial: { k: 'a', on: true, x: '3' },
    steps: [
      { path: '/on', value: false },
      { path: '/k', value: 'b' },
      { path: '/on', value: true },
      { kind: 'reset', path: '/x', twin: { k: 'b', on: true, x: '3' } },
    ],
  },
  {
    title: 'ends the kept array item slot on admission of a different type',
    schema: gated,
    initial: { k: 'a', on: true, x: ['A'] },
    steps: [
      { path: '/on', value: false },
      { path: '/k', value: 'b' },
      { path: '/on', value: true },
      { path: '/k', value: 'a' },
      { path: '/x', value: ['B'] },
      {
        kind: 'reset',
        path: '/x/0',
        twin: { k: 'a', on: true, x: [undefined] },
      },
    ],
  },
  {
    title:
      'keeps an array item slot while the alternate type is never admitted',
    schema: gated,
    initial: { k: 'a', on: true, x: ['A'] },
    steps: [
      { path: '/on', value: false },
      { path: '/k', value: 'b' },
      { path: '/k', value: 'a' },
      { path: '/on', value: true },
      { path: '/x/0', value: 'B' },
      { kind: 'reset', path: '/x/0', twin: { k: 'a', on: true, x: ['A'] } },
    ],
  },
  {
    title: 'loads the item original after a type change at its original index',
    schema: numericList,
    initial: { numeric: false, x: ['3'] },
    steps: [
      { path: '/numeric', value: true },
      { kind: 'reset', path: '/x/0', twin: { numeric: true, x: ['3'] } },
    ],
  },
  {
    title: 'loads the original of the shifted item after insertion and removal',
    schema: numericList,
    initial: { numeric: false, x: ['drop', '3'] },
    steps: [
      { kind: 'insert', path: '/x', index: 0, value: 'inserted' },
      { kind: 'remove', path: '/x', index: 1 },
      { path: '/numeric', value: true },
      { kind: 'reset', path: '/x/1', twin: { numeric: true, x: [7, '3'] } },
    ],
  },
  {
    title: 'loads an inserted original after a type change',
    schema: numericList,
    initial: { numeric: false, x: ['3'] },
    steps: [
      { kind: 'insert', path: '/x', index: 0, value: '4' },
      { path: '/numeric', value: true },
      { kind: 'reset', path: '/x/0', twin: { numeric: true, x: ['4', 7] } },
    ],
  },
  {
    title:
      'keeps a nested array original when a tuple crosses object templates',
    schema: { type: 'array', prefixItems: [nestedList, nestedList] },
    initial: [{ tags: ['A'] }, { tags: ['drop', 'B'] }],
    steps: [
      { kind: 'remove', path: '/1/tags', index: 0 },
      { path: '/1/tags/0', value: 'changed' },
      { kind: 'remove', path: '', index: 0 },
      { kind: 'reset', path: '/0/tags/0', twin: [{ tags: ['B'] }] },
    ],
  },
  {
    title:
      'separates named zero from an array item after an array type round trip',
    schema: alternatives(list, namedZero),
    initial: { k: 'a', x: ['A'] },
    steps: [
      { path: '/x/0', value: 'edited' },
      { path: '/k', value: 'b' },
      { path: '/x/0', value: 'named' },
      { kind: 'reset', path: '/x/0', twin: { k: 'b', x: {} } },
      { path: '/k', value: 'a' },
      { path: '/x', value: ['B'] },
      { kind: 'reset', path: '/x/0', twin: { k: 'a', x: [undefined] } },
      { kind: 'reset', path: '/x', twin: { k: 'a', x: ['A'] } },
    ],
  },
  {
    title: 'recovers named zero after an object to array round trip',
    schema: alternatives(namedZero, list),
    initial: { k: 'a', x: { '0': 'A' } },
    steps: [
      { path: '/x/0', value: 'edited' },
      { path: '/k', value: 'b' },
      { path: '/x', value: ['item'] },
      { kind: 'reset', path: '/x/0', twin: { k: 'b', x: [undefined] } },
      { path: '/k', value: 'a' },
      { path: '/x/0', value: 'changed' },
      { kind: 'reset', path: '/x/0', twin: { k: 'a', x: { '0': 'A' } } },
      { kind: 'reset', path: '/x', twin: { k: 'a', x: { '0': 'A' } } },
      { kind: 'reset', path: '', twin: { k: 'a', x: { '0': 'A' } } },
    ],
  },
  {
    title: 'recovers named zero after an object to leaf round trip',
    schema: alternatives(namedZero, text),
    initial: { k: 'a', x: { '0': 'A' } },
    steps: [
      { path: '/x/0', value: 'edited' },
      { path: '/k', value: 'b' },
      { path: '/x', value: 'text' },
      { path: '/k', value: 'a' },
      { path: '/x/0', value: 'changed' },
      { kind: 'reset', path: '/x/0', twin: { k: 'a', x: { '0': 'A' } } },
    ],
  },
  {
    title: 'ends array item slots when an ancestor changes type',
    schema: alternatives(nestedList, text),
    initial: { k: 'a', x: { tags: ['A'] } },
    steps: [
      { path: '/x/tags/0', value: 'edited' },
      { path: '/k', value: 'b' },
      { path: '/k', value: 'a' },
      { path: '/x/tags', value: ['B'] },
      {
        kind: 'reset',
        path: '/x/tags/0',
        twin: { k: 'a', x: { tags: [undefined] } },
      },
      { kind: 'reset', path: '/x/tags', twin: { k: 'a', x: { tags: ['A'] } } },
      { kind: 'reset', path: '/x', twin: { k: 'a', x: { tags: ['A'] } } },
    ],
  },
  {
    title: 'keeps item originals when a whole write omits an inactive array',
    schema: gatedList,
    initial: { on: true, x: ['A'] },
    steps: [
      { path: '/on', value: false },
      { path: '', value: { on: false } },
      { path: '/on', value: true },
      { path: '/x/0', value: 'B' },
      { kind: 'reset', path: '/x/0', twin: { on: true, x: ['A'] } },
    ],
  },
  {
    title: 'ends item slots when departure clears the array',
    schema: {
      ...gatedList,
      properties: {
        ...gatedList.properties,
        x: { ...list, controls: { active: '../on', unsetOnInactive: true } },
      },
    },
    initial: { on: true, x: ['A'] },
    steps: [
      { path: '/on', value: false },
      { path: '/on', value: true },
      { path: '/x', value: ['B'] },
      { kind: 'reset', path: '/x/0', twin: { on: true, x: [undefined] } },
    ],
  },
  {
    title: 'ends item slots when an ancestor departure replaces the array',
    schema: {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        box: {
          type: 'object',
          controls: { active: '../on', inactiveValue: { arr: ['x'] } },
          properties: { arr: list },
        },
      },
    },
    initial: { on: true, box: { arr: ['A'] } },
    steps: [
      { path: '/on', value: false },
      { path: '/on', value: true, reading: { path: '/box/arr/0', value: 'x' } },
      { path: '/box/arr/0', value: 'B' },
      {
        kind: 'reset',
        path: '/box/arr/0',
        twin: { on: true, box: { arr: [undefined] } },
      },
    ],
  },
  {
    title:
      'keeps item slots when a reaction reverses the selected type provisionally',
    schema: {
      ...provisional,
      properties: {
        k: {
          type: 'string',
          controls: {
            injectTo: (value: unknown) => (value === 'b' ? { '/k': 'a' } : {}),
          },
        },
      },
    },
    initial: { k: 'a', x: ['A'] },
    steps: [
      { path: '/x/0', value: 'B' },
      { path: '/k', value: 'b' },
      { kind: 'reset', path: '/x/0', twin: { k: 'a', x: ['A'] } },
    ],
  },
  {
    title: 'resets virtual constituents through their current node types',
    schema: {
      ...namedSlotSchema,
      properties: { ...namedSlotSchema.properties, y: text, outside: text },
      options: { virtual: { group: { fields: ['x', 'y'] } } },
    },
    initial: { k: 'a', x: '3', y: 'Y', outside: 'same' },
    steps: [
      { path: '/k', value: 'b' },
      { path: '/y', value: 'changed' },
      {
        kind: 'reset',
        path: '/group',
        members: ['/x', '/y'],
        twin: { k: 'b', x: '3', y: 'Y', outside: 'same' },
      },
    ],
  },
  {
    title:
      'does not supply the shifted list value when the same removal changes its type',
    schema: {
      type: 'array',
      allOf: [
        { controls: { active: '#/1 !== undefined' }, items: text },
        { controls: { active: '#/1 === undefined' }, items: number },
      ],
    },
    initial: ['3', '4'],
    steps: [
      { kind: 'remove', path: '', index: 0, reading: { path: '/0', value: 7 } },
      { kind: 'reset', path: '/0', twin: ['4'] },
    ],
  },
  {
    title:
      'does not supply a shifted value when the same tuple tail template changes type',
    schema: {
      type: 'array',
      prefixItems: [{ type: ['string', 'number'] }],
      allOf: [
        { controls: { active: '#/2 !== undefined' }, items: text },
        { controls: { active: '#/2 === undefined' }, items: number },
      ],
    },
    initial: ['1', '3', '4'],
    steps: [
      { kind: 'remove', path: '', index: 1, reading: { path: '/1', value: 7 } },
      { kind: 'reset', path: '/1', twin: ['1', '4'] },
    ],
  },
  {
    title:
      'loads the original of a raw extra promoted into a declared tuple position',
    schema: { type: 'array', prefixItems: [text], items: false },
    initial: ['prefix', 'extra'],
    steps: [
      { path: '', value: ['edited prefix', 'edited extra'] },
      {
        kind: 'remove',
        path: '',
        index: 0,
        reading: { path: '/0', value: 'edited extra' },
      },
      { kind: 'reset', path: '/0', twin: ['extra'] },
    ],
  },
  {
    title:
      'loads a moved original across tuple templates and leaves the emptied slot absent',
    schema: { type: 'array', prefixItems: [text, { type: 'number' }] },
    initial: ['a', 2],
    steps: [
      {
        kind: 'remove',
        path: '',
        index: 0,
        reading: { path: '/0', value: '2' },
      },
      { kind: 'reset', path: '/0', twin: [2] },
      { kind: 'reset', path: '/1', twin: ['2', undefined] },
    ],
  },
  {
    title:
      'ends item slots when departure replaces the array with another array',
    schema: {
      ...gatedList,
      properties: {
        ...gatedList.properties,
        x: {
          ...list,
          controls: { active: '../on', inactiveValue: ['replacement'] },
        },
      },
    },
    initial: { on: true, x: ['A'] },
    steps: [
      { path: '/on', value: false },
      { path: '/on', value: true },
      { path: '/x/0', value: 'B' },
      { kind: 'reset', path: '/x/0', twin: { on: true, x: [undefined] } },
    ],
  },
];
