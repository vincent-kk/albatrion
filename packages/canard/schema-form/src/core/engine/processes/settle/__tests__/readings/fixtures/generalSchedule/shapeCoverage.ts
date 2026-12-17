import type { ProbeForm } from '../../../../../../__tests__/differential-probe/types';
import { terminalChildOpening } from '../../../../../../__tests__/step-reference/engine-readings/fixtures/strategy/terminalChildOpening';
import { strategySwitchSchema } from '../../../../../../__tests__/step-reference/engine-readings/fixtures/strategy/strategySwitchSchema';
import { blockedDownstream } from './blockedDownstream';
import { changingReturnEdge } from './changingReturnEdge';

/** Shape classes exercised by both differential judges, with ordered histories. */
export const shapeCoverage: readonly {
  /** Work classes covered by the corresponding form. */
  classes: readonly string[];
  /** Schema and operations common to both oracles. */
  form: ProbeForm;
}[] = [
  {
    classes: ['virtual groups', 'virtual entries', 'gate selection'],
    form: {
      name: 'group declares a derived tuple only while its gate is open',
      schema: {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          unrelated: { type: 'number' },
          seed: { type: 'number' },
          left: { type: 'number', controls: { derived: '../seed + 2' } },
          right: { type: 'number' },
        },
        options: {
          virtual: {
            pair: {
              fields: ['left', 'right'],
              controls: {
                active: '../on',
                derived: '@.pair(../seed)',
              },
            },
          },
        },
      },
      context: { pair: (seed: number) => [seed, seed + 1] },
      data: { on: true, unrelated: 0, seed: 1, left: 1, right: 2 },
      operations: [
        { path: '/seed', value: 5 },
        { path: '/on', value: false },
        { path: '/left', value: 20 },
        { path: '/on', value: true },
        { path: '/unrelated', value: 1 },
      ],
    },
  },
  {
    classes: ['opening load', 'dormant layouts', 'branched roots'],
    form: terminalChildOpening,
  },
  {
    classes: ['origin', 'closure composition', 'opening load', 'dormant layouts'],
    form: {
      name: 'derived container supplies a nested branch while the enclosing field closes and reopens',
      schema: strategySwitchSchema(
        {
          type: 'object',
          controls: { derived: '@.origin(../seed)' },
          properties: {
            inner: {
              type: 'object',
              properties: {
                x: { type: 'number' },
                y: { type: 'number', controls: { derived: '../x + 1' } },
              },
            },
          },
        },
        { seed: { type: 'number' } },
      ),
      context: { origin: (seed: number) => ({ inner: { x: seed } }) },
      data: { close: false, seed: 1, p: { inner: { x: 1, y: 2 } } },
      operations: [
        { path: '/seed', value: 3 },
        { path: '/close', value: true },
        { path: '/seed', value: 5 },
        { path: '/close', value: false },
        { kind: 'reset', path: '/p' },
      ],
    },
  },
  {
    classes: ['multiple bindings', 'union entries', 'gate selection', 'branched roots'],
    form: {
      name: 'a conditional overlay binds the same union route with a different formula',
      schema: {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          unrelated: { type: 'number' },
          seed: { type: 'number' },
          value: {
            type: ['number', 'string'],
            controls: { derived: '../seed + 1' },
          },
        },
        allOf: [
          {
            controls: { active: './on' },
            properties: {
              value: {
                type: 'string',
                controls: { derived: 'String(../seed)' },
              },
            },
          },
        ],
      },
      data: { on: false, unrelated: 0, seed: 1, value: 2 },
      operations: [
        { path: '/seed', value: 3 },
        { path: '/on', value: true },
        { path: '/seed', value: 5 },
        { path: '/on', value: false },
        { path: '/unrelated', value: 1 },
      ],
    },
  },
  {
    classes: ['array entries', 'array item names', 'array moves', 'array membership', 'non-object roots'],
    form: {
      name: 'array root moves surviving item identities through positional reads',
      schema: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            seed: { type: 'number' },
            own: { type: 'number', controls: { derived: '../seed' } },
            first: { type: 'number', controls: { derived: '/0/seed' } },
          },
        },
      },
      data: [{ seed: 1 }, { seed: 2 }],
      operations: [
        { kind: 'insert', path: '', index: 0, value: { seed: 3 } },
        { path: '/1/seed', value: 4 },
        { kind: 'remove', path: '', index: 0 },
        { kind: 'push', path: '', value: { seed: 5 } },
      ],
    },
  },
  {
    classes: ['tuple position names', 'array entries', 'array moves', 'array membership', 'non-object roots'],
    form: {
      name: 'tuple item at the old front acquires a different declaration when moved',
      schema: {
        type: 'array',
        prefixItems: [
          { type: 'number', controls: { derived: '/2 ?? 1' } },
          { type: 'number', controls: { derived: '(/2 ?? 1) + 1' } },
        ],
        items: { type: 'number' },
      },
      data: [1, 2, 3],
      operations: [
        { kind: 'insert', path: '', index: 0, value: 4 },
        { kind: 'remove', path: '', index: 0 },
        { path: '/2', value: 5 },
        { kind: 'push', path: '', value: 6 },
        { path: '/3', value: 8 },
      ],
    },
  },
  {
    classes: ['non-object roots'],
    form: {
      name: 'a scalar root formula reads context after mount and reset',
      schema: { type: 'number', controls: { derived: '@.seed' } },
      context: { seed: 1 },
      data: 1,
      operations: [
        { kind: 'context', value: { seed: 2 } },
        { kind: 'reset', path: '' },
      ],
    },
  },
  {
    classes: ['return-edge insertion', 'return-edge deletion'],
    form: changingReturnEdge,
  },
  {
    classes: ['budget exhaustion'],
    form: {
      ...blockedDownstream,
      name: 'downstream gate recovers after loop-budget exhaustion',
      operations: [
        ...blockedDownstream.operations,
        { path: '/t', value: false },
        { kind: 'context', value: { changed: true } },
      ],
    },
  },
];
