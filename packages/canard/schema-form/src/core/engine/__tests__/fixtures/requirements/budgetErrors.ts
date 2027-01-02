import { FormErrorCode } from '@/schema-form/errors';

import { findCatalogScene } from './findCatalogScene';
import type { RequirementEntry } from './types';

/** Coupled formulas used to observe budget exhaustion and its diagnostics. */
const derivedLoopSchema = {
  type: 'object',
  properties: {
    a: { type: 'number', controls: { derived: '../b + 1' } },
    b: { type: 'number', controls: { derived: '../a + 1' } },
    c: { type: 'number', controls: { derived: '../a' } },
    u: { type: 'number', controls: { derived: 'Math.min(../v + 1, 2)' } },
    v: { type: 'number', controls: { derived: 'Math.min(../u + 1, 2)' } },
  },
};

/** Inputs protected during initialization of the derived loop. */
const derivedLoopLoad = { a: 0, u: 0, v: 0 };

/** Caller write that no longer protects the supplied derived source. */
const derivedLoopWrite = { set: '/a', value: 5 };

/**
 * Family 4 of the settlement requirement sheet: a loop without a stable answer ends in the budget error, which names
 * the declarations and nodes on the loop and no node that only reads it, counts the repeated passes to the cap of 64,
 * and leaves the form of the last settled input.
 */
export const budgetErrorEntries: readonly RequirementEntry[] = [
  {
    line: 'support-limits/field-flips-its-own-presence',
    scene: findCatalogScene('support-limits/field-flips-its-own-presence'),
  },
  {
    line: 'support-limits/error-names-the-loop-participants',
    scene: findCatalogScene('support-limits/error-names-the-loop-participants'),
  },
  {
    line: 'budget/loop-error-omits-dependent-reader',
    scene: {
      id: 'requirements/error-leaves-out-a-loop-reader',
      origin:
        'The budget error names the loop participants and omits a dependent reader',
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
      decided: {
        sequential: {
          thrown: [`load ${FormErrorCode.BudgetExceeded}`],
          'names /x': true,
          'names /y': true,
        },
      },
    },
  },
  {
    line: 'budget/growing-derived-loop-exhausts-solve-budget',
    scene: {
      id: 'requirements/derived-values-that-grow-each-other',
      origin:
        'A supplied value holds the loop during initialization; a later write exhausts the Solve budget',
      schema: derivedLoopSchema,
      load: derivedLoopLoad,
      steps: [{ note: 'loaded' }, derivedLoopWrite],
      probes: [
        'thrown',
        'status',
        'budget',
        'names /a',
        'names /b',
        'names /c',
        'source /a',
        'source /b',
      ],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        'loaded: thrown': [],
        'loaded: status': 'stable',
        'loaded: budget': undefined,
        'loaded: names /a': false,
        'loaded: names /b': false,
        'loaded: names /c': false,
        'loaded: source /a': 0,
        'loaded: source /b': 1,
        thrown: [`1 ${FormErrorCode.BudgetExceeded}`],
        status: 'degraded',
        budget: 'solve',
        'names /a': true,
        'names /b': true,
        'names /c': false,
        'source /a': 0,
        'source /b': 1,
      },
      decided: {
        sequential: {
          'loaded: thrown': [],
          'loaded: status': 'stable',
          'loaded: budget': undefined,
          'loaded: names /a': false,
          'loaded: names /b': false,
          'loaded: names /c': false,
          'loaded: source /a': 0,
          'loaded: source /b': 1,
          thrown: [`1 ${FormErrorCode.BudgetExceeded}`],
          status: 'degraded',
          budget: 'wave',
          'names /a': true,
          'names /b': false,
          'names /c': false,
          'source /a': 0,
          'source /b': 1,
        },
      },
    },
  },
  {
    line: 'budget/derived-loop-reports-iterations-and-participants',
    scene: {
      id: 'requirements/derived-loop-diagnostic-fields',
      origin:
        'The engine diagnostics record the iteration count and participant metadata',
      schema: derivedLoopSchema,
      load: derivedLoopLoad,
      steps: [derivedLoopWrite],
      probes: ['iterations', 'participants'],
      modes: ['sequential'],
      state: 'expected',
      expected: {
        iterations: 64,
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
      },
      decided: {
        sequential: {
          iterations: 1027,
          participants: [
            {
              kind: 'derived',
              path: '/a',
              schemaPath: '#/properties/a/controls/derived',
            },
          ],
        },
      },
    },
  },
  {
    line: 'support-limits/conditions-that-negate-each-other',
    scene: findCatalogScene('support-limits/conditions-that-negate-each-other'),
  },
  {
    line: 'support-limits/even-ring-of-typing-gates',
    scene: findCatalogScene('support-limits/even-ring-of-typing-gates'),
  },
];
