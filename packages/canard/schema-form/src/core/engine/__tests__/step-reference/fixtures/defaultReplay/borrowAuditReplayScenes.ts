import type { AuthoredSchema } from '../../../../types/jsonSchema';
import type { ReplayOperation, ReplayScene } from './types';

/** A list whose untouched items stay borrowable while a sibling changes. */
const list: AuthoredSchema = { type: 'array', items: { type: 'object', properties: { a: { type: 'number' } } } };
const items = Array.from({ length: 6 }, (_, a) => ({ a }));

/**
 * @param holder - Schema of the object holding the shape under test
 * @param value - Its initial value
 * @param operations - Edits after mount
 * @returns The shape inside `holder`, beside a list and a scalar sibling.
 */
function beside(holder: AuthoredSchema, value: unknown, operations: readonly ReplayOperation[]): ReplayScene {
  return {
    schema: { type: 'object', properties: { holder, rows: list, sibling: { type: 'number' } } },
    value: { holder: value, rows: items, sibling: 0 },
    operations,
  };
}

/** A sibling write, a root reset, then a root write and a reset again. */
const resets = (value: unknown): ReplayOperation[] => [
  { kind: 'write', path: '/sibling', value: 1 },
  { kind: 'reset', path: '' },
  { kind: 'write', path: '/rows/1/a', value: 10 },
  { kind: 'write', path: '', value: { holder: value, rows: [...items, { a: 6 }], sibling: 2 } },
  { kind: 'reset', path: '' },
];

/** A physical `x` and a virtual `x` composed over the given fields. */
const samePointer = (fields: string[], extra: Record<string, AuthoredSchema> = {}): AuthoredSchema => ({
  type: 'object',
  properties: { x: { type: 'string' }, a: { type: 'number' }, ...extra },
  options: { virtual: { x: { fields } } },
});

/** A dormant field accepting a string or a number, the only declaration of its pointer. */
const multiType = (active: string | false): AuthoredSchema => ({
  type: 'object',
  properties: { on: { type: 'boolean' }, x: { type: ['string', 'number'], controls: { active } } },
});

/** A discriminated record whose dormant variant has a child two levels deep. */
const variants: AuthoredSchema = {
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: { kind: { type: 'string' } },
  oneOf: [
    { properties: { kind: { const: 'a' }, plain: { type: 'string' } } },
    { properties: { kind: { const: 'b' }, deep: { type: 'object', properties: { inner: { type: 'object', properties: { leaf: { type: 'string', default: 'd' } } } } } } },
  ],
};

/**
 * Five of the audit's six scenes (audit-borrow-equivalence.md, section E), each in the variants that make its cell
 * bite. Scene 3 lives in borrowAuditCoverageScenes.ts while the tip's coverage gap on it stays open.
 */
export const borrowAuditReplayScenes: readonly (readonly [string, ReplayScene])[] = [
  ['audit 2a: an unallocated dormant multi-type field, the pointer\'s only type winner, then a root write adding an item',
    beside(multiType(false), { on: false, x: 7 }, resets({ on: false, x: 'seven' }))],
  ['audit 2b: an allocated dormant multi-type field, the pointer\'s only type winner, then a root write adding an item',
    beside(multiType('../on === true'), { on: true, x: 7 }, [
      { kind: 'write', path: '/holder/on', value: false },
      ...resets({ on: false, x: 'seven' }),
    ])],
  ['audit 4: a terminal field inside a borrowed interval, then sibling writes', {
    schema: {
      type: 'object',
      properties: {
        rows: { type: 'array', items: { type: 'object', properties: { a: { type: 'number' }, box: { type: 'object', options: { terminal: true } } } } },
        sibling: { type: 'number' },
      },
    },
    value: { rows: Array.from({ length: 6 }, (_, a) => ({ a, box: { k: a } })), sibling: 0 },
    operations: [
      { kind: 'write', path: '/sibling', value: 1 },
      { kind: 'write', path: '/rows/4/a', value: 40 },
      { kind: 'insert', path: '/rows', index: 0, value: { a: -1, box: { k: -1 } } },
      { kind: 'write', path: '/sibling', value: 2 },
    ],
  }],
  ['audit 5: a dormant variant\'s child two levels deep changes in a borrowed record', {
    schema: { type: 'object', properties: { records: { type: 'array', items: variants }, sibling: { type: 'number' } } },
    value: { records: [{ kind: 'a', plain: 'p0' }, { kind: 'a', plain: 'p1', deep: { inner: { leaf: 'stored' } } }, { kind: 'b' }], sibling: 0 },
    operations: [
      { kind: 'write', path: '/sibling', value: 1 },
      { kind: 'write', path: '/records/1', value: { kind: 'a', plain: 'p1', deep: { inner: { leaf: 'changed' } } } },
      { kind: 'write', path: '/sibling', value: 2 },
      { kind: 'write', path: '/records/1/kind', value: 'b' },
      { kind: 'write', path: '/records/0', value: { kind: 'a', plain: 'p0', deep: { inner: { leaf: 'dormant' } } } },
      { kind: 'write', path: '/records/2/deep/inner/leaf', value: 'deep' },
      { kind: 'write', path: '/sibling', value: 3 },
    ],
  }],
  ['audit 6: three items with injections, one moved, then a sibling write', {
    schema: {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              v: { type: 'number', controls: { injectTo: (value: unknown, context: { dataPath: string }) =>
                ({ '../tag': `${String(value)}@${context.dataPath}` }) } },
              tag: { type: 'string' },
            },
          },
        },
        sibling: { type: 'number' },
      },
    },
    value: { items: [{ v: 0 }, { v: 1 }, { v: 2 }], sibling: 0 },
    operations: [
      { kind: 'move', path: '/items', from: 0, to: 2 },
      { kind: 'write', path: '/sibling', value: 1 },
      { kind: 'write', path: '/items/0/v', value: 10 },
      { kind: 'write', path: '/sibling', value: 2 },
    ],
  }],
];

/**
 * Scenes of this file whose form names a virtual group like a real property of the same object: construction
 * refuses them (FormErrorCode.VirtualNameConflict), so they leave every replay corpus and are asserted refused.
 */
export const borrowAuditVirtualNameConflicts: readonly (readonly [string, ReplayScene])[] = [
  ['audit 1a: physical and virtual x on one pointer, the virtual output undefined, borrowed beside a list, then resets',
    beside(samePointer(['a']), { x: 'hi' }, resets({ x: 'hi' }))],
  ['audit 1b: physical and virtual x on one pointer, the virtual output defined, borrowed beside a list, then resets',
    beside(samePointer(['a']), { x: 'hi', a: 1 }, resets({ x: 'hi', a: 1 }))],
  ['audit 1c: a physical scalar x and a virtual x composing two fields publish different values, then resets',
    beside(samePointer(['a', 'b'], { b: { type: 'string' } }), { x: 'scalar', a: 1, b: 'two' }, [
      ...resets({ x: 'scalar', a: 1, b: 'two' }),
      { kind: 'write', path: '/holder/a', value: 5 },
      { kind: 'write', path: '/sibling', value: 3 },
    ])],
];
