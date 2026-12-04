import { expect, it, vi } from 'vitest';

import { EMPTY_FIELD_MEMORY } from '../../utils/modelState/emptyFieldMemory';
import { StoreOverlay } from '../../utils/sources/StoreOverlay';
import { solve } from '../solve';
import { settleEquations } from '../utils/graph/settleEquations';
import { LayoutRegisters } from '../utils/graph/settleLayout/registers/LayoutRegisters';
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
  const registers = new LayoutRegisters<number>();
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
  const installed = openLayoutRelation(owner).held;
  if (!installed || installed.size !== 1) throw new Error('Expected one installed certificate');
  const write = vi.spyOn(installed, 'set');
  const remove = vi.spyOn(installed, 'delete');
  const stage = vi.spyOn(StoreOverlay.prototype, 'set');
  try {
    expect(settleEquations(input, false).root.output).toBe(0);
    expect(openLayoutRelation(owner).held).toBe(installed);
    expect(stage).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  } finally {
    write.mockRestore();
    remove.mockRestore();
    stage.mockRestore();
  }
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
  const installed = openLayoutRelation(owner).held;
  if (!installed || installed.size !== 1) throw new Error('Expected the complete certificate');
  const checkpoint = [...installed];
  const diagnostic = settleEquations({
    ...input, context: { oscillates: true }, canonicalBindings,
  }, false);
  expect(diagnostic.exhausted).toHaveLength(1);
  expect([...installed]).toEqual(checkpoint);
  expect(openLayoutRelation(owner).held).toBeUndefined();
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
