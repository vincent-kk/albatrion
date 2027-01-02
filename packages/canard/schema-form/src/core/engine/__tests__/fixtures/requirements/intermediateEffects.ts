import { ABSENT } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';

import { findCatalogScene } from './findCatalogScene';
import type { RequirementEntry } from './types';

/**
 * Family 1 of the settlement requirement sheet: a declaration acts on a state the settlement does not end in, and
 * its effect stays (frame invariant S2).
 */
export const intermediateEffectEntries: readonly RequirementEntry[] = [
  {
    line: 'settlement/derived-null-satisfies-if-at-load',
    scene: findCatalogScene('settlement/derived-null-satisfies-if-at-load'),
  },
  {
    line: 'settlement/stale-derived-satisfies-gate-on-write',
    scene: findCatalogScene('settlement/stale-derived-satisfies-gate-on-write'),
  },
  {
    line: 'settlement/gate-reads-before-default-fill',
    scene: findCatalogScene('settlement/gate-reads-before-default-fill'),
  },
  {
    line: 'settlement/gate-reads-later-gated-sibling-as-absent',
    scene: findCatalogScene(
      'settlement/gate-reads-later-gated-sibling-as-absent',
    ),
  },
  {
    line: 'settlement/item-gate-reads-later-gated-sibling-as-absent',
    scene: findCatalogScene(
      'settlement/item-gate-reads-later-gated-sibling-as-absent',
    ),
  },
  {
    line: 'settlement/stale-derived-switches-on-a-loop',
    scene: findCatalogScene('settlement/stale-derived-switches-on-a-loop'),
  },
  {
    line: 'derived-order/chain-reads-round-start-value',
    scene: findCatalogScene('derived-order/chain-reads-round-start-value'),
  },
  {
    line: 'event-rules/inject-from-a-middle-pass-node',
    scene: findCatalogScene('event-rules/inject-from-a-middle-pass-node'),
  },
  {
    line: 'event-rules/same-value-reset-fires-once',
    scene: findCatalogScene('event-rules/same-value-reset-fires-once'),
  },
  {
    line: 'settlement/value-rule-write-to-middle-pass-node',
    scene: findCatalogScene('settlement/value-rule-write-to-middle-pass-node'),
  },
  {
    line: 'derived-order/restored-dependency-recalculates-edited-field',
    scene: {
      id: 'requirements/derived-reads-shape-before-fill',
      origin:
        'A derived value the user edited is replaced although its input is equal at both commits',
      schema: {
        type: 'object',
        properties: {
          k: { type: 'boolean' },
          m: {
            type: 'string',
            default: 'on',
            controls: { active: '../k === true' },
          },
          n: {
            type: 'string',
            controls: { active: "../k !== true || ../m === 'on'" },
          },
          t: {
            type: 'string',
            controls: { derived: "../n === undefined ? 'gone' : ../n" },
          },
        },
      },
      load: { k: false, n: 'x' },
      steps: [
        { set: '/t', value: '99' },
        { note: 'edited' },
        { set: '/k', value: true },
      ],
      probes: ['value /n', 'value /t', 'refresh /t'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        'edited: value /n': 'x',
        'edited: value /t': '99',
        'edited: refresh /t': true,
        'value /n': 'x',
        'value /t': 'x',
        'refresh /t': true,
      },
    },
  },
  {
    line: 'event-rules/fill-triggers-clear-before-injection-replacement',
    scene: {
      id: 'requirements/unset-on-a-fill-an-inject-replaces',
      origin:
        'A field reacts to a newly given default that an injection replaces',
      schema: (log) => ({
        type: 'object',
        properties: {
          s: {
            type: 'string',
            controls: {
              inject: (value: unknown) => {
                log(value);
                return value === 'go' ? { '../t': 'final' } : {};
              },
            },
          },
          t: {
            type: 'string',
            default: 'mid',
            controls: { active: "../s === 'go'" },
          },
          y: {
            type: ['string', 'null'],
            default: 'Y',
            controls: { derived: "../t === 'mid' ? null : undefined" },
          },
        },
      }),
      load: { s: 'no', y: 'keep' },
      steps: [{ set: '/s', value: 'go' }],
      probes: ['log', 'value /t', 'value /y'],
      modes: ['sequential'],
      state: 'expected',
      expected: { log: ['go'], 'value /t': 'final', 'value /y': null },
      decided: {
        sequential: { log: ['go'], 'value /t': 'mid', 'value /y': null },
      },
    },
  },
  {
    line: 'departure/injection-exit-keeps-source-until-return',
    scene: {
      id: 'requirements/kept-source-of-a-leaving-node',
      origin:
        'An injection makes a field leave, its source stays, and the field returns with it',
      schema: {
        type: 'object',
        properties: {
          flag: {
            type: 'boolean',
            controls: {
              inject: (value: unknown) => ({ '../g': value === true }),
            },
          },
          g: { type: 'boolean' },
          x: {
            type: 'string',
            controls: { active: '../g !== true' },
          },
        },
      },
      load: { flag: false, g: false, x: 'keep' },
      steps: [
        { set: '/flag', value: true },
        { note: 'on' },
        { set: '/flag', value: false },
      ],
      probes: ['value /g', 'value /x', 'inactive /x'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        'on: value /g': true,
        'on: value /x': ABSENT,
        'on: inactive /x': ['keep'],
        'value /g': false,
        'value /x': 'keep',
        'inactive /x': [],
      },
    },
  },
];
