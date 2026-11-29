import { ABSENT } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/types';

import { findCatalogScene } from './findCatalogScene';
import type { RequirementEntry } from './types';

/**
 * Family 1 of the settlement requirement sheet: a declaration acts on a state the settlement does not end in, and
 * its effect stays (frame invariant S2).
 */
export const intermediateEffectEntries: readonly RequirementEntry[] = [
  {
    line: 'D',
    scene: findCatalogScene('settlement/derived-null-satisfies-if-at-load'),
  },
  {
    line: 'X1',
    scene: findCatalogScene('settlement/stale-derived-satisfies-gate-on-write'),
  },
  {
    line: 'X5',
    scene: findCatalogScene('settlement/gate-reads-before-default-fill'),
  },
  {
    line: 'X6',
    scene: findCatalogScene(
      'settlement/gate-reads-later-gated-sibling-as-absent',
    ),
  },
  {
    line: 'X6 array',
    scene: findCatalogScene(
      'settlement/item-gate-reads-later-gated-sibling-as-absent',
    ),
  },
  {
    line: '632',
    scene: findCatalogScene('settlement/stale-derived-switches-on-a-loop'),
  },
  {
    line: 'X2',
    scene: findCatalogScene('derived-order/chain-reads-round-start-value'),
  },
  {
    line: 'X3',
    scene: findCatalogScene('event-rules/inject-from-a-middle-pass-node'),
  },
  {
    line: 'GAP-1',
    scene: findCatalogScene('event-rules/same-value-reset-fires-once'),
  },
  {
    line: 'middle-pass write',
    scene: findCatalogScene('settlement/value-rule-write-to-middle-pass-node'),
  },
  {
    line: 'H2',
    scene: {
      id: 'requirements/derived-reads-shape-before-fill',
      origin:
        'second design evaluation H2 (scene FILL-a): a derived value the user edited is replaced although its input is equal at both commits',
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
        'value /t': '99',
        'refresh /t': false,
      },
    },
  },
  {
    line: 'M5',
    scene: {
      id: 'requirements/unset-on-a-fill-an-inject-replaces',
      origin:
        'second design evaluation M5 (scene UNSET): an unsetValue fires on a filled value that an injectTo replaces in the same settlement',
      schema: (log) => ({
        type: 'object',
        properties: {
          s: {
            type: 'string',
            controls: {
              injectTo: (value: unknown) => {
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
            type: 'string',
            default: 'Y',
            controls: { unsetValue: "../t === 'mid'" },
          },
        },
      }),
      load: { s: 'no', y: 'keep' },
      steps: [{ set: '/s', value: 'go' }],
      probes: ['log', 'value /t', 'value /y'],
      modes: ['sequential'],
      state: 'expected',
      expected: { log: ['go'], 'value /t': 'final', 'value /y': 'keep' },
    },
  },
  {
    line: 'M4',
    scene: {
      id: 'requirements/unset-source-of-a-leaving-node',
      origin:
        'second design evaluation M4 (scene EXIT): an unsetValue clears a node that leaves in the same settlement, and the node returns',
      schema: {
        type: 'object',
        properties: {
          flag: {
            type: 'boolean',
            controls: {
              injectTo: (value: unknown) => ({ '../g': value === true }),
            },
          },
          g: { type: 'boolean' },
          x: {
            type: 'string',
            controls: {
              unsetValue: '../flag === true',
              active: '../g !== true',
            },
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
