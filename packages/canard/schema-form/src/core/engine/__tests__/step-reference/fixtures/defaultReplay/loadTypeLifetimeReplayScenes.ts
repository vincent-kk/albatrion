import type { AuthoredSchema } from '../../../../types/jsonSchema';
import type { ReplayOperation, ReplayScene } from './types';

/** A trailing list keeps intervals borrowable while later loads rebuild the load types. */
const list: AuthoredSchema = { type: 'array', items: { type: 'object', properties: { a: { type: 'number' } } } };
const items = Array.from({ length: 8 }, (_, a) => ({ a }));

/**
 * @param schema - Object schema of the first property, `sub`
 * @param sub - Its initial value
 * @param operations - Edits after mount
 * @returns The scene with the list after `sub` and a defaulted sibling.
 */
function besideList(schema: AuthoredSchema, sub: unknown, operations: readonly ReplayOperation[]): ReplayScene {
  return {
    schema: { type: 'object', properties: { sub: schema, other: { type: 'number', default: 1 }, rows: list } },
    value: { sub, rows: items },
    operations,
  };
}

/** Later loads that keep most of the form, so the load types of untouched intervals are forwarded. */
const loads = (sub: unknown): ReplayOperation[] => [
  { kind: 'write', path: '/other', value: 2 },
  { kind: 'write', path: '', value: { sub, other: 3, rows: items } },
  { kind: 'reset', path: '' },
  { kind: 'write', path: '/rows/2/a', value: 20 },
  { kind: 'write', path: '', value: { sub, other: 4, rows: [...items, { a: 8 }] } },
];

/** Shapes where the load type winner and the path winner of one pointer sit at different positions. */
export const loadTypeLifetimeReplayScenes: readonly (readonly [string, ReplayScene])[] = [
  ['an unallocated dormant field followed by an allocated dormant one on one pointer under loads', besideList(
    {
      type: 'object',
      properties: { on: { type: 'boolean' }, x: { type: 'string', controls: { active: false } } },
      allOf: [{ controls: { active: '../on === true' }, properties: { x: { type: 'string', default: 'branch' } } }],
    },
    { on: false, x: 'stored' },
    [...loads({ on: false, x: 'stored' }), { kind: 'write', path: '/sub/on', value: true }, { kind: 'write', path: '/sub/on', value: false }],
  )],
  ['a live field followed by a kept one on one pointer under loads', besideList(
    {
      type: 'object',
      properties: { on: { type: 'boolean' }, x: { type: 'string' } },
      allOf: [{ controls: { active: '../on === true' }, properties: { x: { type: 'string', default: 'again' } } }],
    },
    { on: true, x: 'live' },
    loads({ on: true, x: 'live' }),
  )],
];

/**
 * Scenes of this file whose form names a virtual group like a real property of the same object: construction
 * refuses them (FormErrorCode.VirtualNameConflict), so they leave every replay corpus and are asserted refused.
 */
export const loadTypeLifetimeVirtualNameConflicts: readonly (readonly [string, ReplayScene])[] = [
  ['a physical and a virtual field on one pointer under loads', besideList(
    { type: 'object', properties: { x: { type: 'string' }, a: { type: 'number' } }, options: { virtual: { x: { fields: ['a'] } } } },
    { x: 'hi', a: 1 },
    loads({ x: 'hi', a: 1 }),
  )],
  ['a dormant physical field sharing a pointer with a live virtual one under loads', besideList(
    {
      type: 'object',
      properties: { x: { type: 'string', controls: { active: false } }, a: { type: 'number' } },
      options: { virtual: { x: { fields: ['a'] } } },
    },
    { x: 'parked', a: 1 },
    loads({ x: 'parked', a: 5 }),
  )],
];
