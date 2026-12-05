import type { ReplayScene } from './types';

/** Conditional declarations with conflicting effective types at one occurrence. */
const conflictingNumber = { type: 'number' } as const;
const conflictingString = { type: 'string' } as const;
const staysOn = { active: 'true' };

/** Preserve a fields-entry declaration in one shared template at two data depths. */
function templateFields(control: 'visible' | 'readOnly'): ReplayScene {
  return {
    schema: {
      type: 'object',
      properties: {
        flag: { type: 'boolean', default: false },
        x: { $ref: '#/$defs/Q' },
        g: {
          type: 'object',
          properties: {
            flag: { type: 'boolean', default: true },
            y: { $ref: '#/$defs/Q' },
          },
        },
      },
      $defs: {
        Q: {
          type: 'object',
          properties: {
            a: { type: 'string', default: 'v' },
            t: { type: 'string', default: 't' },
          },
          controls: { fields: [{
            targets: ['t'],
            controls: { [control]: '../flag === true' },
          }] },
        },
      },
    },
    value: {},
    operations: [{ kind: 'write', path: '/g/flag', value: false }],
  };
}

const emptyItem: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      f: { type: 'boolean' },
      g: { type: 'boolean' },
      h: { type: 'boolean' },
      kind: { type: 'string' },
      group: {
        type: 'object',
        default: { la: ['P'] },
        controls: { active: '../h === true' },
        properties: {
          la: {
            type: 'array',
            controls: { active: '../../g === true' },
            items: { type: 'string', default: 'D', controls: { active: '../../../f === true' } },
          },
          lb: {
            type: 'array',
            allOf: [
              { controls: { active: '../../kind === "a"' }, items: { type: 'string', default: 'A' } },
              { controls: { active: '../../kind === "b"' }, items: { type: 'number', default: 7 } },
            ],
          },
        },
      },
      tup: { type: 'array', prefixItems: [{ type: 'string', default: 'T' }], items: { type: 'number' } },
      nest: { type: 'array', items: { type: 'array', items: { type: 'string', default: 'N' } } },
      comp: {
        type: 'array',
        controls: { active: '../g === true', unsetOnInactive: true },
        items: { type: 'string', controls: { unsetOnInactive: false } },
      },
    },
  },
  value: { f: true, g: true, h: true, kind: 'a', group: { la: ['x', 'y'], lb: ['p', 'q'] },
    tup: ['t', 1], nest: [['n', 'm']], comp: ['c', 'd'] },
  operations: [
    { kind: 'write', path: '/group/lb', value: [3, '', ''] },
    { kind: 'write', path: '/comp', value: [''], merge: true },
  ],
};

const emptyIntersection: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      first: { type: 'boolean' }, second: { type: 'boolean' }, stay: { type: 'boolean' },
      source: { type: 'string' },
      target: { type: 'string', controls: { derived: '../source' } },
      filled: { type: 'string', default: 'F', controls: { active: '../first' } },
      departed: { type: 'string', controls: { active: '../stay', unsetOnInactive: true } },
    },
    allOf: [
      { controls: { active: './first' }, properties: { shared: conflictingNumber } },
      { controls: { active: './second' }, properties: { shared: conflictingString } },
    ],
  },
  value: { first: false, second: false, stay: true, source: 'A', departed: 'held' },
  operations: [{ kind: 'write', path: '', value: { first: true, second: true, stay: false, source: 'B' }, merge: true }],
  recordOperationErrors: true,
};

const lastDefault: ReplayScene = {
  schema: {
    type: 'object',
    controls: { fields: [
      { targets: ['own', 'item'], controls: { default: 'item-first' } },
      { targets: ['own', 'item'], controls: { default: 'item-last' } },
    ] },
    allOf: [{
      controls: { default: 'fragment' },
      properties: {
        own: { type: 'string', default: 'standard', controls: { default: 'own' } },
        item: { type: 'string', default: 'standard' },
        fragment: { type: 'string', default: 'standard' },
      },
    }],
    properties: { standard: { type: 'string', default: 'standard' } },
  },
  value: {},
};

const guardExit: ReplayScene = {
  schema: {
    type: 'object',
    properties: { kind: { type: 'string', default: 'tag_0' } },
    allOf: [0, 1].map((index) => ({
      if: {
        properties: { kind: { const: `tag_${index}` } },
        required: ['kind'],
      },
      then: {
        properties: {
          [`payload_${index}_a`]: { type: 'string' as const, default: 'A' },
          [`payload_${index}_b`]: { type: 'number' as const, default: 1 },
          [`payload_${index}_c`]: { type: 'boolean' as const, default: true },
        },
      },
    })),
  },
  validator: {
    compile: () => () => null,
    compileGuard: (_schema, pointer) => (input) => {
      const kind = input && typeof input === 'object' ? Reflect.get(input, 'kind') : undefined;
      if (kind === 'tag_1') throw new Error('guard failed after input changed');
      return kind === 'tag_0' && pointer.includes('/0/');
    },
  },
  value: undefined,
  recordOperationErrors: true,
  operations: [{ kind: 'write', path: '/kind', value: 'tag_1' }],
};

const retryContext: ReplayScene = {
  schema: {
    type: 'object',
    properties: { kind: { type: 'string' } },
    anyOf: [{ controls: { active: '@.gate()' }, properties: { payload: { type: 'string', default: 'P' } } }],
  },
  value: { kind: 'a' },
  context: { gate: () => true },
  recordOperationErrors: true,
  operations: [
    { kind: 'context', value: { gate: () => { throw new Error('gate'); } } },
    { kind: 'write', path: '', value: { kind: 'b' } },
  ],
};

const targetConflict: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      a: { type: 'object', allOf: [
        { controls: staysOn, properties: { shared: conflictingNumber } },
        { controls: staysOn, properties: { shared: conflictingString } },
      ] },
      first: { type: 'string', controls: { injectTo: () => ({ '../missing1': 'X' }) } },
      second: { type: 'string', controls: { injectTo: () => ({ '../missing2': 'Y' }) } },
      filled: { type: 'string', default: 'fill' },
    },
  },
  value: undefined,
  mount: false,
  operations: [{ kind: 'write', path: '', value: { a: { shared: 1 }, first: 'go', second: 'go' } }],
  recordOperationErrors: true,
};

/** Failed or withdrawn publications exercised against the closed frozen engine. */
export const reachedViewReplays: readonly (readonly [string, ReplayScene])[] = [
  ['fields-entry template visible with an outer path', templateFields('visible')],
  ['fields-entry template readOnly with an outer path', templateFields('readOnly')],
  ['seeded empty-item array edits', emptyItem],
  ['empty type intersection with a fill and an exit', emptyIntersection],
  ['last selected default in declaration order', lastDefault],
  ['guard failure during selected branch exit', guardExit],
  ['failed context condition retried after a write', retryContext],
  ['missing injection targets after a conflict', targetConflict],
];
