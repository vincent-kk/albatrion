import { expect, it } from 'vitest';

import { EMPTY_FIELD_MEMORY } from '../../utils/modelState/emptyFieldMemory';
import { settleEquations } from '../utils/graph/settleEquations';
import { LayoutRegisters } from '../utils/graph/settleLayout/registers/LayoutRegisters';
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
