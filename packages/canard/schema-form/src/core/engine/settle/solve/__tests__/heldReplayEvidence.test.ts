import { expect, it } from 'vitest';

import { EMPTY_FIELD_MEMORY } from '../../utils/modelState/emptyFieldMemory';
import { solve } from '../solve';
import type { LoopCharge } from '../types/loopCharge';
import type { LayoutProjectionState } from '../types/projectionState';
import { settleEquations } from '../utils/graph/settleEquations';
import { LayoutRegisters } from '../utils/graph/settleLayout/registers/LayoutRegisters';
import { readHeldCertificate } from '../utils/graph/settleLayout/registers/readHeldCertificate';
import { replayHeldComponent } from '../utils/graph/settleLayout/registers/replayHeldComponent';
import { projectField } from '../utils/projection/projectField';
import { makeSolveInput } from './makeSolveInput';

it('restarts a scalar certificate whose installed key alone was withdrawn', () => {
  const seed = makeSolveInput(
    { type: 'number', controls: { derived: '5' } },
    0,
  );
  const source = seed.sources.get('root');
  const expression = seed.blueprint.expressions[0];
  if (!source || !expression)
    throw new Error('Expected the bound root formula');
  const owner = {};
  const input = {
    ...seed,
    nextInstance: 1,
    sources: new Map([['root', { ...source, instance: 0 }]]),
    previouslyLiveInstances: new Set([0]),
    memory: new Map([
      [
        0,
        {
          ...EMPTY_FIELD_MEMORY,
          derivedKey: { declaration: expression.schemaPath, inputs: [] },
        },
      ],
    ]),
    canonicalBindings: { owner, edits: new Map() },
  };
  const first = solve(input);
  if (first.kind !== 'solved')
    throw new Error('Expected a completed scalar certificate');
  expect(first.view.output).toBe(0);
  const next = solve({
    ...input,
    memory: new Map(),
    canonicalBindings: {
      ...input.canonicalBindings,
      previous: first.view,
      keyEdits: new Map([[0, undefined]]),
    },
  });
  expect(next.kind).toBe('solved');
  if (next.kind === 'solved') expect(next.view.output).toBe(5);
});

it('sweeps a compound held loop before charging a synthetic register replay', () => {
  const seed = makeSolveInput(
    {
      type: 'object',
      options: { terminal: true },
      controls: { derived: '({ value: 1 })', watch: ['./missing'] },
    },
    { value: 1 },
  );
  const source = seed.sources.get('root');
  const expression = seed.blueprint.expressions[0];
  if (!source || !expression)
    throw new Error('Expected the bound root formula');
  const key = { declaration: expression.schemaPath, inputs: [undefined] };
  const input = {
    ...seed,
    sources: new Map([['root', { ...source, instance: 0 }]]),
    previouslyLiveInstances: new Set([0]),
    memory: new Map([[0, { ...EMPTY_FIELD_MEMORY, derivedKey: key }]]),
  };
  const { equations, edges } = settleEquations(input, false);
  const [equation] = equations;
  if (equation?.kind !== 'derived')
    throw new Error('Expected a derived occurrence');
  expect(edges).toEqual([[0]]);
  const state: LayoutProjectionState = {
    input,
    expressions: new Map(),
    arrayPositions: new Map(),
    recursivePositions: new Map(),
    tupleEvaluations: new Map(),
    decisions: new LayoutRegisters(),
    computed: new LayoutRegisters(),
  };
  const root = projectField(state, input.blueprint.root, []);
  const cells = {
    value: { key, strategy: 'terminal', value: root.held, isFormula: false },
  } as const;
  expect(readHeldCertificate(state, equation, root, cells)).toBeDefined();
  const budget = new Map<string, LoopCharge>();
  expect(
    replayHeldComponent(
      state,
      [equation],
      { ...cells, hasStableScalars: false },
      root,
      budget,
      false,
      false,
    ),
  ).toBeUndefined();
  expect([...budget]).toEqual([]);
  expect([...state.computed]).toEqual([]);
});

it('does not reuse a charged sweep from a previous physical restart', () => {
  const seed = makeSolveInput(
    { type: 'number', controls: { derived: 'Math.max(0, ./ ?? 0)' } },
    1,
  );
  const source = seed.sources.get('root');
  const expression = seed.blueprint.expressions[0];
  if (!source || !expression)
    throw new Error('Expected a self-reading formula');
  const key = { declaration: expression.schemaPath, inputs: [1] };
  const input = {
    ...seed,
    sources: new Map([['root', { ...source, instance: 0 }]]),
    previouslyLiveInstances: new Set([0]),
    memory: new Map([[0, { ...EMPTY_FIELD_MEMORY, derivedKey: key }]]),
  };
  const { equations, edges } = settleEquations(input, false);
  const [equation] = equations;
  if (equation.kind !== 'derived')
    throw new Error('Expected a derived occurrence');
  expect(edges).toEqual([[0]]);
  const state: LayoutProjectionState = {
    input,
    expressions: new Map(),
    arrayPositions: new Map(),
    recursivePositions: new Map(),
    tupleEvaluations: new Map(),
    decisions: new LayoutRegisters(),
    computed: new LayoutRegisters(),
  };
  const root = projectField(state, input.blueprint.root, []);
  const certificate = {
    value: { key, strategy: 'terminal', value: root.held, isFormula: false },
    hasStableScalars: true,
  } as const;
  expect(readHeldCertificate(state, equation, root, certificate)).toEqual([
    true,
    1,
    [1],
    'terminal',
  ]);
  const prior = { count: 2, inputs: [true, 0, [0], 'terminal'] };
  const budget = new Map<string, LoopCharge>([[equation.rule.key, prior]]);
  expect(
    replayHeldComponent(
      state,
      [equation],
      certificate,
      root,
      budget,
      false,
      false,
    ),
  ).toBeUndefined();
  expect(budget.get(equation.rule.key)).toBe(prior);
  expect(state.computed.size).toBe(0);
});
