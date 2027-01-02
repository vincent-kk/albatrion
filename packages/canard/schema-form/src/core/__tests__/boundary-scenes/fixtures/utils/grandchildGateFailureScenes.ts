import { FormErrorCode } from '@/schema-form/errors';

import type { BlueprintSchema } from '../../../../engine';
import { ABSENT, type BoundaryScene } from '../types';

/** Three declarations whose relative positions can change when the gate sees its input. */
const PROPERTIES = {
  f: { type: 'string' },
  sub: {
    type: 'object',
    properties: {
      x: { type: 'string', controls: { active: '../../b === 1' } },
    },
  },
  b: { type: 'number' },
} satisfies Record<string, BlueprintSchema>;

/** The original property order and every permutation of its declarations. */
const ORDERS: readonly (readonly (keyof typeof PROPERTIES)[])[] = [
  ['f', 'sub', 'b'],
  ['f', 'b', 'sub'],
  ['sub', 'f', 'b'],
  ['sub', 'b', 'f'],
  ['b', 'f', 'sub'],
  ['b', 'sub', 'f'],
];

/** A root gate reads a grandchild admitted only once its sibling is available. */
const GATED_DEFAULT: BlueprintSchema = {
  controls: { active: '@.t(./sub/x)' },
  properties: { f: { default: 'B' } },
};

/** Restating f's type leaves its schema equal and gives the gate an independent allOf sibling. */
const FIELD_TYPE: BlueprintSchema = { properties: { f: { type: 'string' } } };

/** Original form plus both declaration orders when a sibling also contributes to f. */
const FRAGMENT_ORDERS: readonly {
  readonly suffix: string;
  readonly allOf: BlueprintSchema[];
}[] = [
  { suffix: '', allOf: [GATED_DEFAULT] },
  { suffix: '-gate-before-type', allOf: [GATED_DEFAULT, FIELD_TYPE] },
  { suffix: '-type-before-gate', allOf: [FIELD_TYPE, GATED_DEFAULT] },
];

/** The selected default, emitted input, and both failure channels. */
const PROBES = ['value /f', 'value /sub/x', 'thrown', 'reports', 'status'];

/** A value-inspecting condition that distinguishes absent input from a false test. */
const CONTEXT = {
  t: (value: unknown) => {
    if (value === undefined) throw new Error('t needs a value');
    return value === 'y';
  },
};

/** Replaced failures disappear in every declaration order; the last failing evaluation remains. */
export const grandchildGateFailureScenes: readonly BoundaryScene[] = [
  ...FRAGMENT_ORDERS.flatMap(({ suffix, allOf }) =>
    ORDERS.map(
      (order, index): BoundaryScene => ({
        id:
          'settlement/root-gate-throws-on-a-grandchild-a-later-sibling-admits' +
          (index === 0 ? '' : '-' + order.join('-')) +
          suffix,
        origin:
          'A later successful evaluation replaces the gate failure in every property order.',
        schema: {
          type: 'object',
          properties: Object.fromEntries(
            order.map((name) => [name, PROPERTIES[name]]),
          ),
          allOf,
        },
        context: CONTEXT,
        load: { sub: { x: 'y' }, b: 1 },
        steps: [],
        probes: PROBES,
        modes: ['sequential'],
        state: 'expected',
        expected: {
          'value /f': 'B',
          'value /sub/x': 'y',
          thrown: [],
          reports: [],
          status: 'stable',
        },
      }),
    ),
  ),
  {
    id: 'settlement/root-gate-throws-when-the-grandchild-stays-absent',
    origin:
      'The grandchild never becomes live, so the final evaluation still throws.',
    schema: { type: 'object', properties: PROPERTIES, allOf: [GATED_DEFAULT] },
    context: CONTEXT,
    load: { sub: { x: 'y' }, b: 0 },
    steps: [],
    probes: PROBES,
    modes: ['sequential'],
    state: 'expected',
    expected: {
      'value /f': undefined,
      'value /sub/x': ABSENT,
      thrown: [`load ${FormErrorCode.ExpressionThrew}`],
      reports: [`error ${FormErrorCode.ExpressionThrew} load`],
      status: 'degraded',
    },
    // The first evaluation reads the loaded grandchild, and the default it gives stays once the grandchild leaves.
    decided: {
      sequential: {
        'value /f': 'B',
        'value /sub/x': ABSENT,
        thrown: [`load ${FormErrorCode.ExpressionThrew}`],
        reports: [`error ${FormErrorCode.ExpressionThrew} load`],
        status: 'degraded',
      },
    },
  },
];
