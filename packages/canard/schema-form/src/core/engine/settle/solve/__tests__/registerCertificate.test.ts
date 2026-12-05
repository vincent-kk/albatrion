import { expect, it } from 'vitest';

import { EMPTY_FIELD_MEMORY } from '../../utils/modelState/emptyFieldMemory';
import { solve } from '../solve';
import { settleEquations } from '../utils/graph/settleEquations';
import { openRegisterPrefix } from '../utils/graph/settleLayout/registers/openRegisterPrefix';
import { CheckpointRows } from '../utils/projection/candidate/rows/CheckpointRows';
import { openRegisterFixture } from './openRegisterFixture';
import { openLayoutRelation } from '../utils/graph/settleLayout/relations/openLayoutRelation';
import { makeSolveInput } from './makeSolveInput';

it.each(['a changed consumed fact', 'a changed incoming key'])(
  'restarts a certified computation for %s',
  (change) => {
    const seed = makeSolveInput(
      { type: 'number', controls: { derived: '@.desired' } },
      0,
    );
    const expression = seed.blueprint.expressions[0];
    const initial = seed.sources.get('root');
    if (!expression || !initial) throw new Error('Expected an authored root');
    const context = { desired: 1 };
    const memory = new Map([
      [0, {
        ...EMPTY_FIELD_MEMORY,
        derivedKey: { declaration: expression.schemaPath, inputs: [context] },
      }],
    ]);
    const owner = {};
    const initialInput = {
      ...seed,
      sources: new Map([['root', { ...initial, instance: 0 }]]),
      previouslyLiveInstances: new Set([0]),
      context,
      memory,
      canonicalBindings: { owner, edits: new Map() },
    };
    expect(settleEquations(initialInput, false).root.output).toBe(0);
    const replacesKey = change === 'a changed incoming key';
    const actual = settleEquations({
      ...initialInput,
      memory: replacesKey ? new Map() : memory,
      context: replacesKey ? context : { desired: 2 },
    }, false);
    expect(actual.root.output).toBe(replacesKey ? 1 : 2);
  },
);

it('restores only the touched cells of the last complete sweep in order', () => {
  const registers = openRegisterFixture((value: number, order) => ({ value, order }));
  registers.set('first', 1);
  registers.set('last', 2);
  const untouched = registers.readCell('last');
  registers.beginSweep();
  registers.delete('first');
  registers.set('transient', 3);
  expect(registers.finishSweep(true)).toBe(2);
  expect([...registers]).toEqual([['first', 1], ['last', 2]]);
  expect(registers.readCell('last')).toBe(untouched);
});

it('enumerates a deleted and reinstalled register after earlier installations', () => {
  const registers = openRegisterFixture((value: number, order) => ({ value, order }));
  registers.set('first', 1);
  registers.set('last', 2);
  registers.beginSweep();
  registers.delete('first');
  registers.set('first', 3);
  registers.finishSweep(false);
  expect([...registers]).toEqual([['last', 2], ['first', 3]]);
});

it('exposes a checkpoint writer only after it reaches the current prefix', () => {
  const { root } = settleEquations(makeSolveInput({ type: 'number' }, 1), false);
  const draft = new CheckpointRows();
  draft.record(root, root.source);
  const { slot } = root.source;
  const cell = {
    proof: 1,
    order: 1,
    value: { key: { declaration: '#', inputs: [] }, strategy: 'terminal', value: 1, isFormula: false },
  } as const;
  draft.writeFormula(slot, cell);
  const { computed } = openRegisterPrefix(new CheckpointRows(draft.finish(false)));
  expect(computed.get(slot)).toBeUndefined();
  expect(computed.has(slot)).toBe(false);
  computed.reuse(slot, cell);
  expect(computed.get(slot)).toBe(cell.value);
  expect([...computed.keys()]).toEqual([slot]);
});

it('shares a gate cell with equal presence, decision and installation order', () => {
  const { root } = settleEquations(makeSolveInput({ type: 'number' }, 1), false);
  const draft = new CheckpointRows();
  const address = draft.record(root, root.source);
  const original = { value: undefined, order: 1 };
  draft.writeDecision(address, 'gate', original);
  const working = new CheckpointRows(draft.finish(false));

  working.writeDecision(address, 'gate', { ...original });
  expect(working.readDecision(address, 'gate')).toBe(original);

  const moved = { ...original, order: 2 };
  working.writeDecision(address, 'gate', moved);
  expect(working.readDecision(address, 'gate')).toBe(moved);

  const decided = { ...moved, value: false };
  working.writeDecision(address, 'gate', decided);
  expect(working.readDecision(address, 'gate')).toBe(decided);
  working.writeDecision(address, 'gate', undefined);
  expect(working.readDecision(address, 'gate')).toBeUndefined();
});

it('does not rewrite a certificate that the next complete Solve substitutes', () => {
  const seed = makeSolveInput({ type: 'number', controls: { derived: '@.desired' } }, 0);
  const expression = seed.blueprint.expressions[0];
  const source = seed.sources.get('root');
  if (!expression || !source) throw new Error('Expected an authored root');
  const context = { desired: 1 };
  const owner = {};
  const input = {
    ...seed,
    sources: new Map([['root', { ...source, instance: 0 }]]),
    previouslyLiveInstances: new Set([0]),
    context,
    memory: new Map([
      [0, {
        ...EMPTY_FIELD_MEMORY,
        derivedKey: { declaration: expression.schemaPath, inputs: [context] },
      }],
    ]),
    canonicalBindings: { owner, edits: new Map() },
  };
  expect(settleEquations(input, false).root.output).toBe(0);
  const relation = openLayoutRelation(owner);
  const installed = relation.unpublishedCheckpoint?.()?.rows.read(0)?.formula;
  expect(installed?.proof).toBeTruthy();
  expect(settleEquations(input, false).root.output).toBe(0);
  expect(relation.unpublishedCheckpoint?.()?.rows.read(0)?.formula).toBe(installed);
});

it('discards provisional certificate changes after an exhausted layout', () => {
  const input = makeSolveInput({
    type: 'number',
    controls: { derived: '@.oscillates ? (./ === 1 ? 0 : 1) : ./' },
  }, 1);
  const owner = {};
  const canonicalBindings = { owner, edits: new Map() };
  const settled = settleEquations({
    ...input, context: { oscillates: false }, canonicalBindings,
  }, false);
  expect(settled.exhausted).toEqual([]);
  const relation = openLayoutRelation(owner);
  const installed = relation.unpublishedCheckpoint?.()?.rows.read(0)?.formula;
  expect(installed?.proof).toBeTruthy();
  const diagnostic = settleEquations({
    ...input, context: { oscillates: true }, canonicalBindings,
  }, false);
  expect(diagnostic.exhausted).toHaveLength(1);
  expect(relation.unpublishedCheckpoint?.()?.rows.read(0)?.formula).toBe(installed);
  expect(relation.allowsHeld).toBe(false);
});

it('pins retained register reads when a later Solve replaces the same slot', () => {
  const seed = makeSolveInput(
    { type: 'number', controls: { derived: '2' } },
    2,
  );
  const source = seed.sources.get('root');
  const expression = seed.blueprint.expressions[0];
  if (!source || source.rawContainer !== undefined || !expression)
    throw new Error('Expected a bound scalar formula');
  const installed = { ...source, instance: 0 };
  const sources = new Map([['root', installed]]);
  const input = {
    ...seed,
    sources,
    previouslyLiveInstances: new Set([0]),
    memory: new Map([
      [0, {
        ...EMPTY_FIELD_MEMORY,
        derivedKey: { declaration: expression.schemaPath, inputs: [] },
      }],
    ]),
  };
  const first = solve(input);
  if (first.kind !== 'solved') throw new Error('Expected a selected checkpoint');
  const owner = {};
  const canonicalBindings = {
    owner,
    edits: new Map(),
    previous: first.view,
  };
  settleEquations({ ...input, canonicalBindings }, false);
  const retained = settleEquations({ ...input, canonicalBindings }, false);
  expect(retained.computed.get('root')?.value).toBe(2);

  const replaced = { ...installed, value: 3 };
  const next = settleEquations({
    ...input,
    sources: new Map([['root', replaced]]),
    canonicalBindings: {
      ...canonicalBindings,
      edits: new Map([['root', replaced]]),
      isModeChanged: true,
    },
    disableAutomaticWrites: true,
  }, false);
  expect(next.computed.get('root')?.value).toBe(3);
  expect(retained.computed.get('root')?.value).toBe(2);
});
