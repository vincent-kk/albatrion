import { it } from 'vitest';

import { cloneLite } from '@winglet/common-utils/object';

import { step } from '../../../__tests__/step-reference/step';
import type { Value } from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { callerWrite } from '../../utils/writes/callerWrite';
import { copyCallerInput } from '../../utils/writes/copyCallerInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

/**
 * An object whose virtual group `group` covers the listed members.
 * @param properties - The object's real properties
 * @param fields - The group's members in tuple order
 * @param controls - The group's controls, member declarations included
 * @param extra - Further keywords of the object, such as fragments or `controls.fields`
 * @returns The authored root schema
 */
const form = (
  properties: Record<string, Value>,
  fields: string[],
  controls: Record<string, Value>,
  extra: Record<string, Value> = {},
) => ({
  type: 'object',
  ...extra,
  properties,
  options: { virtual: { group: { fields, controls } } },
});

/** One caller write: the property name and the written value. */
type Write = [name: string, value: Value];

/**
 * Load and write on the engine and on the reference, comparing every operation.
 * @param schema - Authored root schema shared by both
 * @param data - Loaded data
 * @param writes - Caller writes after the load, in order
 */
const compare = (
  schema: ReturnType<typeof form>,
  data: Value,
  writes: Write[] = [],
): void => {
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let reference = step(schema, undefined, { kind: 'load', value: data });
  compareSettlementReading(
    state,
    settle(state, {
      kind: 'load',
      scope: 'mount',
      value: copyCallerInput(cloneLite(data), state.blueprint.root),
      option: WriteOption.None,
    }),
    reference,
  );
  for (const [name, value] of writes) {
    reference = step(schema, reference.state, { path: '/' + name, value });
    compareSettlementReading(
      state,
      settle(state, {
        kind: 'write',
        write: callerWrite(
          { path: [name] },
          copyCallerInput(value),
          WriteOption.None,
        ),
      }),
      reference,
    );
  }
};

const string = { type: 'string' };
const ordered = form(
  {
    on: { type: 'boolean' },
    a: { type: 'string', default: 'own' },
    b: { type: 'string', default: 'own' },
    c: { type: 'string', default: 'own' },
  },
  ['a', 'b', 'c'],
  { active: '../on === true', default: ['group', undefined, 'group'] },
  {
    allOf: [{ properties: { c: { default: 'fragment' } } }],
    controls: { fields: [{ targets: ['b'], controls: { default: 'fields' } }] },
  },
);
const gatedFormula = form(
  {
    on: { type: 'boolean' },
    src: string,
    a: { type: 'string', default: 'own' },
  },
  ['a'],
  { active: '../on === true', derived: '[ ../src ]' },
);
const inactiveMembers = form(
  {
    aOn: { type: 'boolean' },
    src: string,
    a: { type: 'string', controls: { active: '../aOn === true' } },
    b: { type: 'string', controls: { active: '../aOn === true' } },
  },
  ['a', 'b'],
  { default: ['group', undefined], derived: '[ undefined , ../src ]' },
);

const cases: [string, ReturnType<typeof form>, Value, Write[]][] = [
  [
    'the group alone declares',
    form({ a: string }, ['a'], { default: ['g'] }),
    {},
    [],
  ],
  [
    'the group declares another key',
    form({ src: string, a: { type: 'string', default: 'own' } }, ['a'], {
      derived: '[ ../src ]',
    }),
    {},
    [['src', 's']],
  ],
  [
    'both declare',
    form({ a: { type: 'string', default: 'own' }, b: string }, ['a', 'b'], {
      default: ['ga', 'gb'],
    }),
    {},
    [],
  ],
  [
    'the parent fragment and fields entry also declare (on)',
    ordered,
    { on: true },
    [],
  ],
  [
    'the parent fragment and fields entry also declare (off)',
    ordered,
    { on: false },
    [],
  ],
  [
    'the member declares its own derived',
    form(
      {
        own: string,
        src: string,
        a: { type: 'string', controls: { derived: '../own' } },
      },
      ['a'],
      { derived: '[ ../src + "!" ]' },
    ),
    { own: 'o', src: 's' },
    [['own', 'p']],
  ],
  [
    'an element is undefined',
    form(
      {
        a: { type: 'string', default: 'own' },
        b: { type: 'string', default: 'own' },
      },
      ['a', 'b'],
      { default: [undefined, 'x'] },
    ),
    {},
    [],
  ],
  [
    'the derived returns a longer tuple',
    form({ src: string, a: string }, ['a'], { derived: '[ ../src , ../src ]' }),
    { a: 'held' },
    [['src', 's']],
  ],
  [
    'the derived returns no tuple',
    form({ src: string, a: string }, ['a'], { derived: '../src' }),
    { a: 'held' },
    [['src', 's']],
  ],
  [
    'the group active changes',
    gatedFormula,
    { on: false, src: 's' },
    [
      ['on', true],
      ['on', false],
      ['src', 't'],
    ],
  ],
  [
    'a member is inactive',
    inactiveMembers,
    { aOn: false },
    [
      ['src', 's'],
      ['aOn', true],
    ],
  ],
  [
    'the load supplies data',
    form({ a: string, b: string }, ['a', 'b'], { default: ['ga', 'gb'] }),
    { a: 'loaded' },
    [],
  ],
  [
    'a member the group derives is edited',
    form({ src: string, a: string }, ['a'], { derived: '[ ../src ]' }),
    { src: 'x' },
    [
      ['a', 'manual'],
      ['src', 'y'],
    ],
  ],
];

it.each(cases)(
  'reads a virtual group member declaration like the reference when %s',
  (_, schema, data, writes) => compare(schema, data, writes),
);
