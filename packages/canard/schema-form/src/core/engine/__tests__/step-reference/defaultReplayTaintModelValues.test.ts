import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { createDerivedKeyInputReplayProbe } from './fixtures/defaultReplay/createDerivedKeyInputReplayProbe';
import { createTaintJudge } from './fixtures/defaultReplay/createTaintJudge';
import { readFormulaModelValueScenes } from './fixtures/defaultReplay/readFormulaModelValueScenes';

const [[inputName, inputScene], [heldName, heldScene]] = readFormulaModelValueScenes();

it('permits the model object received when ' + inputName, async () => {
  const run = await buildDefaultReplay('current', createDerivedKeyInputReplayProbe());
  const actual = run(inputScene, undefined, { taint: true });
  expect(actual.output).toStrictEqual({ box: { n: 3 }, result: 3 });
  expect(actual.taint?.filter(({ holder }) => holder.startsWith('handler '))).toStrictEqual([]);
}, 60_000);

it('permits the model object received when ' + heldName, async () => {
  const run = await buildDefaultReplay('current');
  const actual = run(heldScene, undefined, { taint: true });
  expect(actual.heldFormulas?.flat()).toContain('/result');
  expect(actual.taint?.filter(({ holder }) => holder.startsWith('handler '))).toStrictEqual([]);
}, 60_000);

const derivedKey = { declaration: '/formula', inputs: [{ n: 1 }] };
const derivedResult = { key: derivedKey, value: { n: 1 }, isFormula: true, strategy: 'terminal' };
const formulaCell = { value: derivedResult, order: 0, proof: 1 };
const decisions = new Map([['/formula', formulaCell]]);
const bindings: object[] = [{ rule: 'test' }];
const row = { bindings, decisions };
const rank = [0, 1];
const containers = {
  derivedKey,
  inputs: derivedKey.inputs,
  derivedResult,
  formulaCell,
  tupleEvaluation: { inputs: [{ n: 1 }], result: [1, 2], didThrow: false },
  record: { runtime: {}, path: '/model' },
  row,
  map: decisions,
  register: { decisions, formula: formulaCell, owner: {} },
  readings: [{ rank }],
  rank,
};

it.each(Object.entries(containers))('reports the exact internal %s object received by an authored handler', (name, value) => {
  const judge = createTaintJudge({ schema: { type: 'object' }, value: {} });
  judge.internals.push(['solved', { [name]: value }]);
  judge.handlerCall([value]);
  judge.check();
  expect(judge.crossings).toStrictEqual([{ step: 0, holder: 'handler 0.0', origin: 'step 0 solved.' + name }]);
});
