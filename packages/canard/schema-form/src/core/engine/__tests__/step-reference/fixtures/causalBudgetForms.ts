import { causalBudgetDecision } from './causalBudgetDecision';
import { causalBudgetRows } from './causalBudgetRows';
import { causalBudgetTable } from './causalBudgetTable';
import { causalBudgetTree } from './causalBudgetTree';
import type { CausalBudgetForm } from './observeCausalBudget';

/** The binary template's authored branches. */
const binary = ['left', 'right'];

/** Starts a reaction cascade from exactly one supplied item. */
const push = {
  kind: 'push',
  path: '/rows',
  value: 0,
} satisfies CausalBudgetForm['write'];

/** Test tree with a scalar default and all recursive positions supplied by the caller. */
const suppliedTree = (depth: number): object =>
  depth
    ? { left: suppliedTree(depth - 1), right: suppliedTree(depth - 1) }
    : {};

/** Continue the cycle across the two mutually exclusive attachments. */
const increment = (value: unknown) =>
  typeof value === 'number' ? { '../a': value + 1 } : {};

/** Cases whose materialization or injection spreads across an unbounded layer. */
export const branchingBudgetForms: readonly CausalBudgetForm[] = [
  {
    name: '2 binary own active',
    schema: causalBudgetTree(binary, 'own'),
    data: {},
    maxLayers: 16,
  },
  {
    name: '3 ternary own active',
    schema: causalBudgetTree([...binary, 'middle'], 'own'),
    data: {},
    maxLayers: 16,
  },
  {
    name: '4 binary fields gate',
    schema: causalBudgetTree(binary, 'fields'),
    data: {},
    maxLayers: 16,
  },
  {
    name: '8 branching injectTo',
    schema: causalBudgetRows(2),
    data: { rows: [] },
    write: push,
    maxLayers: 16,
  },
];

/** Cases that exercise chain caps, independent origins and finite recursion. */
export const unchangedBudgetForms: readonly CausalBudgetForm[] = [
  {
    name: '1 unary materialization',
    schema: causalBudgetTree(['next'], 'own'),
    data: {},
  },
  {
    name: '5 independent supplied items',
    schema: causalBudgetRows(0),
    data: { rows: Array.from({ length: 100 }, (_, index) => index) },
  },
  {
    name: '6 finite binary tree',
    schema: causalBudgetTree(binary, 'own', 6),
    data: {},
  },
  {
    name: '7 append chain',
    schema: causalBudgetRows(1),
    data: { rows: [] },
    write: push,
  },
  {
    name: '9 distinct defaults and a formula',
    data: {},
    schema: {
      type: 'object',
      properties: {
        ...Object.fromEntries(
          Array.from({ length: 65 }, (_, index) => [
            'n' + index,
            { type: 'number', default: 1 },
          ]),
        ),
        result: { type: 'number', controls: { derived: '../n64 + 1' } },
      },
    },
  },
  {
    name: '10 detached and reattached rules',
    data: { a: 0 },
    write: { path: '/a', value: 1 },
    schema: {
      type: 'object',
      properties: { a: { type: 'number' } },
      allOf: [
        {
          controls: { active: './a % 2 === 0' },
          properties: { a: { controls: { injectTo: increment } } },
        },
        {
          controls: { active: './a % 2 !== 0' },
          properties: { a: { controls: { injectTo: increment } } },
        },
      ],
    },
  },
];

/** Realistic demanded trees and forms with independently supplied rows. */
export const realisticBudgetForms: readonly CausalBudgetForm[] = [
  {
    name: 'R1 comment tree own active',
    schema: causalBudgetTree(binary, 'own', 13),
    data: {},
  },
  {
    name: 'R1 comment tree fields',
    schema: causalBudgetTree(binary, 'fields', 12),
    data: {},
  },
  {
    name: 'R2 shared node default',
    schema: causalBudgetDecision('node'),
    data: {},
  },
  {
    name: 'R2 separate branch defaults',
    schema: causalBudgetDecision('branch'),
    data: {},
  },
  {
    name: 'R2 supplied decision tree',
    schema: causalBudgetDecision('supplied'),
    data: suppliedTree(5),
  },
  {
    name: 'R3 caller-supplied org chart',
    data: Array.from({ length: 40 }, () => ({
      reports: Array.from({ length: 3 }, () => ({ reports: [] })),
    })),
    schema: {
      type: 'array',
      items: { $ref: '#/$defs/node' },
      $defs: {
        node: {
          type: 'object',
          properties: {
            reports: { type: 'array', items: { $ref: '#/$defs/node' } },
            score: { type: 'number', default: 1 },
          },
        },
      },
    },
  },
  {
    name: 'R4 30 gated wizard steps',
    data: {},
    schema: {
      type: 'object',
      properties: Object.fromEntries(
        Array.from({ length: 30 }, (_, index) => [
          's' + index,
          {
            type: 'number',
            default: 1,
            controls: {
              active: index ? '../s' + (index - 1) + ' === 1' : true,
            },
          },
        ]),
      ),
    },
  },
  { name: 'R5 supplied table with zero reactions', ...causalBudgetTable(0) },
  { name: 'R5 supplied table with one reaction', ...causalBudgetTable(1) },
  { name: 'R5 supplied table with four reactions', ...causalBudgetTable(4) },
];
