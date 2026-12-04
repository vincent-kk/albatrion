import { expect, it } from 'vitest';

import { EMPTY_FIELD_MEMORY } from '../../utils/modelState/emptyFieldMemory';
import { settleEquations } from '../utils/graph/settleEquations';
import { readHeldCertificate } from '../utils/graph/settleLayout/registers/readHeldCertificate';
import { makeSolveInput } from './makeSolveInput';

it.each([
  {
    name: 'a live scalar with the same key',
    derived: '5',
    inputs: [],
    live: true,
    eligible: true,
  },
  {
    name: 'an inactive lifetime with a matching key',
    derived: '5',
    inputs: [],
    live: false,
    eligible: false,
  },
  {
    name: 'a context object with a matching key',
    derived: '@.amount',
    inputs: [{ amount: 4 }],
    live: true,
    eligible: false,
  },
  {
    name: 'a context read with an absent output key',
    derived: '@.amount',
    inputs: [undefined],
    live: true,
    eligible: false,
  },
  {
    name: 'a gate in the same layout',
    active: './ === 0',
    inputs: [],
    live: true,
    eligible: false,
  },
])('checks held register eligibility for $name', (check) => {
  const input = {
    ...makeSolveInput(
      {
        type: 'object',
        properties: {
          formula: {
            type: 'number',
            controls: check.active
              ? { active: check.active }
              : { derived: check.derived },
          },
        },
      },
      { formula: 0 },
    ),
    context: { amount: 4 },
  };
  const solution = settleEquations(input, false);
  const [equation] = solution.equations;
  const [projected] = solution.root.children;
  if (!equation || !projected) throw new Error('Expected one bound occurrence');
  const declaration =
    equation.kind === 'derived'
      ? equation.rule.expression.schemaPath
      : equation.rule.gate.schemaPath;
  const instance = 1;
  const root = {
    ...solution.root,
    children: [{ ...projected, source: { ...projected.source, instance } }],
  };
  const state = {
    input: {
      ...input,
      previouslyLiveInstances: new Set(check.live ? [instance] : []),
      memory: new Map([
        [
          instance,
          {
            ...EMPTY_FIELD_MEMORY,
            derivedKey: {
              declaration,
              inputs: check.inputs,
            },
          },
        ],
      ]),
    },
    expressions: new Map(),
    arrayPositions: new Map(),
    recursivePositions: new Map(),
    computed: new Map(),
    decisions: new Map(),
    tupleEvaluations: new Map(),
  };
  const held = readHeldCertificate(state, equation, root, {
    value: {
      key: { declaration, inputs: check.inputs },
      strategy: 'terminal',
      value: 0,
      isFormula: false,
    },
  });
  expect(held?.[1]).toBe(check.eligible ? 0 : undefined);
});
