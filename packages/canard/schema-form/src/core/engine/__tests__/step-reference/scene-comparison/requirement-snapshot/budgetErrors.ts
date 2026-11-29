import { FormErrorCode } from '@/schema-form/errors';

import { findCatalogScene } from './findCatalogScene';
import type { RequirementEntry } from './types';

/**
 * Family 4 of the settlement requirement sheet: a loop without a stable answer ends in the budget error, which names
 * the declarations and nodes on the loop and no node that only reads it, counts the repeated passes to the cap of 50,
 * and leaves the caller's sources (frame invariants S3, S4, S5 and S8).
 */
export const budgetErrorEntries: readonly RequirementEntry[] = [
  {
    line: 'node flips its own presence',
    scene: findCatalogScene('support-limits/field-flips-its-own-presence'),
  },
  {
    line: 'participants of a presence loop',
    scene: findCatalogScene('support-limits/error-names-the-loop-participants'),
  },
  {
    line: 'H1',
    scene: {
      id: 'requirements/error-leaves-out-a-loop-reader',
      origin:
        'second design evaluation H1 (E7b plus y): the budget error names a node that only reads the loop',
      schema: {
        type: 'object',
        properties: {
          x: {
            type: 'string',
            default: 'D',
            controls: { active: '../x === undefined' },
          },
          y: { type: 'string', controls: { active: '../x !== undefined' } },
        },
      },
      load: { y: 'v' },
      steps: [],
      probes: ['thrown', 'names /x', 'names /y'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        thrown: [`load ${FormErrorCode.BudgetExceeded}`],
        'names /x': true,
        'names /y': false,
      },
    },
  },
  {
    line: 'loop without a fixed point',
    scene: {
      id: 'requirements/derived-values-that-grow-each-other',
      origin:
        'settlement design section 5, a loop without a fixed point: two derived values that each add one to the other',
      schema: {
        type: 'object',
        properties: {
          a: { type: 'number', controls: { derived: '../b + 1' } },
          b: { type: 'number', controls: { derived: '../a + 1' } },
          c: { type: 'number', controls: { derived: '../a' } },
          u: { type: 'number', controls: { derived: 'Math.min(../v + 1, 2)' } },
          v: { type: 'number', controls: { derived: 'Math.min(../u + 1, 2)' } },
        },
      },
      load: { a: 0, u: 0, v: 0 },
      steps: [],
      probes: [
        'thrown',
        'status',
        'budget',
        'iterations',
        'names /a',
        'names /b',
        'names /c',
        'participants',
        'source /a',
        'source /b',
      ],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        thrown: [`load ${FormErrorCode.BudgetExceeded}`],
        status: 'degraded',
        budget: 'derive',
        iterations: 50,
        'names /a': true,
        'names /b': true,
        'names /c': false,
        participants: [
          {
            kind: 'derived',
            path: '/a',
            schemaPath: '#/properties/a/controls/derived',
          },
          {
            kind: 'derived',
            path: '/b',
            schemaPath: '#/properties/b/controls/derived',
          },
        ],
        'source /a': 0,
        'source /b': undefined,
      },
    },
  },
  {
    line: 'conditions that negate each other',
    scene: findCatalogScene('support-limits/conditions-that-negate-each-other'),
  },
  {
    line: 'unreachable fixed point',
    scene: findCatalogScene('support-limits/even-ring-of-typing-gates'),
  },
];
