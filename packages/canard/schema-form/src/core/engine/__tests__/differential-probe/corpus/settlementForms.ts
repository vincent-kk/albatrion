import { fillScenes } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/scenes/fills';
import { rewrittenDerivedTargetEntries } from '@/schema-form/core/engine/__tests__/fixtures/requirements/rewrittenDerivedTargets';
import type { FieldNode } from '@/schema-form/core/surface';

import { defaultPlacements } from '../../step-reference/defaultPlacements';
import { liveRuleSchema } from '../../step-reference/liveRuleSchema';
import type { ProbeForm } from '../types';
import { orderForms } from './orderForms';

/** Number used as a field in focused forms. */
const number = { type: 'number' };
/** String used as a field in focused forms. */
const string = { type: 'string' };
/** Boolean used as a field in focused forms. */
const boolean = { type: 'boolean' };

/**
 * Generate the isolated forms that make authored policy differences observable.
 * @param seed - Value variation used by the same rule topology.
 * @returns Forms in independent engine lifetimes.
 */
export function settlementForms(seed: number): ProbeForm[] {
  let engine: FieldNode | undefined;
  return [
    ...orderForms(seed),
    {
      name: 'batch-reads-and-reverses',
      schema: {
        type: 'object',
        properties: {
          input: {
            ...number,
            controls: {
              injectTo: (value: unknown) =>
                value === seed + 1 ? { '/receipt': 7 } : undefined,
            },
          },
          receipt: number,
        },
      },
      data: { input: seed, receipt: 0 },
      operations: [
        {
          kind: 'batch',
          writes: [
            { path: '/input', value: seed + 1 },
            { path: '/input', value: seed },
          ],
        },
      ],
    },
    {
      name: 'supplied-derived',
      schema: {
        type: 'object',
        properties: {
          input: number,
          result: { ...number, controls: { derived: '../input + 1' } },
        },
      },
      data: { input: seed, result: 90 },
      operations: [
        { path: '/input', value: seed + 2 },
        { kind: 'form-reset', value: { input: seed, result: 90 } },
      ],
    },
    {
      name: 'default-placement',
      schema: defaultPlacements('node', 'fragment'),
      data: {},
    },
    {
      name: 'trimmed-condition',
      schema: {
        type: 'object',
        properties: {
          list: {
            type: 'array',
            items: { ...string, nullable: true, options: { omitEmpty: false } },
            options: { omitTrailingEmpty: true },
          },
          gate: { ...string, controls: { active: '../list/1 === null' } },
          formula: {
            ...string,
            controls: {
              derived: '../list/1 === undefined ? "absent" : "present"',
            },
          },
        },
      },
      data: { list: ['first', null], gate: 'held' },
    },
    {
      name: 'throwing-condition',
      schema: {
        type: 'object',
        properties: {
          mode: string,
          branch: {
            ...string,
            controls: {
              active: '@.permit(../mode)',
              inactiveValue: 'replacement',
            },
          },
        },
      },
      context: {
        permit(value: unknown) {
          if (value === 'throw') throw new Error('gate failure');
          return value === 'on';
        },
      },
      data: { mode: 'on', branch: 'held' },
      operations: [
        { path: '/mode', value: 'throw' },
        { path: '/mode', value: 'off' },
      ],
    },
    {
      name: 'live-rule-attachment',
      schema: liveRuleSchema,
      data: { flag: false, source: 'A', target: 'manual' },
      operations: [
        { path: '/flag', value: true },
        { path: '/source', value: 'B' },
      ],
    },
    {
      name: 'union-source',
      schema: {
        type: 'object',
        properties: {
          narrow: boolean,
          value: { type: ['string', 'number'] },
        },
        allOf: [
          {
            controls: { active: './narrow === true' },
            properties: { value: number },
          },
        ],
      },
      data: { narrow: false, value: String(seed) },
      operations: [
        { path: '/narrow', value: true },
        { path: '/narrow', value: false },
        {
          path: '',
          merge: true,
          value: { narrow: true, value: String(seed + 1) },
        },
        { path: '/narrow', value: false },
      ],
    },
    {
      name: 'default-before-handler',
      schema: {
        type: 'object',
        properties: {
          source: {
            ...string,
            default: 'filled',
            controls: {
              injectTo: (value: unknown) =>
                value === 'filled'
                  ? { '/receipt': 'right' }
                  : { '/receipt': 'early' },
            },
          },
          receipt: { ...string, default: 'default' },
        },
      },
      data: {},
    },
    {
      name: 'returning-derived-input',
      schema: {
        type: 'object',
        properties: {
          a: { ...number, default: 1 },
          value: { ...number, controls: { derived: '../a + 1' } },
          kick: {
            ...number,
            controls: {
              injectTo: (value: unknown) =>
                value === 1 ? { '/a': 2, '/phase': 1 } : undefined,
            },
          },
          phase: {
            ...number,
            controls: {
              injectTo: (value: unknown) =>
                value === 1 ? { '/a': 1 } : undefined,
            },
          },
        },
      },
      data: {},
      operations: [
        { path: '/value', value: 99 },
        { path: '/kick', value: 1 },
      ],
    },
    ...rewrittenDerivedTargetEntries.flatMap(
      ({ line, scene: { schema, load } }) =>
        typeof schema === 'object'
          ? [
              {
                name: line,
                schema,
                data: load,
                operations: [{ path: '/y', value: 2 }],
              },
            ]
          : [],
    ),
    ...fillScenes.flatMap(({ id, schema, load }) =>
      typeof schema !== 'object' ? [] : [{ name: id, schema, data: load }],
    ),
    {
      name: 'container-default-rest',
      schema: {
        type: 'object',
        properties: {
          box: {
            type: 'object',
            default: { held: 'default', rest: 'filled' },
            properties: { held: string, rest: string },
          },
        },
      },
      data: { box: { held: 'loaded' } },
    },
    {
      name: 'mutual-injection-budget',
      schema: {
        type: 'object',
        properties: {
          x: {
            ...number,
            controls: {
              injectTo: (value: unknown) =>
                typeof value === 'number' ? { '/y': value + 1 } : undefined,
            },
          },
          y: {
            ...number,
            controls: {
              injectTo: (value: unknown) =>
                typeof value === 'number' ? { '/x': value + 1 } : undefined,
            },
          },
        },
      },
      data: {},
      operations: [{ path: '/x', value: seed }],
    },
    {
      name: 'handler-public-write',
      schema: {
        type: 'object',
        properties: {
          source: {
            ...string,
            controls: {
              injectTo(value: unknown) {
                if (value === 'start')
                  engine?.find('/target')?.setValue('callback');
              },
            },
          },
          target: string,
        },
      },
      data: {},
      operations: [{ path: '/source', value: 'start' }],
      bindEngine: (root) => {
        engine = root;
      },
    },
    {
      name: 'whole-write-omits-hidden',
      schema: {
        type: 'object',
        properties: {
          flag: boolean,
          visible: string,
          hidden: { ...string, controls: { active: '../flag === true' } },
        },
      },
      data: { flag: true, visible: 'old', hidden: 'held' },
      operations: [
        { path: '/flag', value: false },
        { path: '', value: { flag: false, visible: 'new' } },
        { path: '/flag', value: true },
      ],
    },
  ];
}
