import { createDefaultScenario } from '../../../scale-table/fixtures/scenarios/defaultScenarios';
import { flagInfluenceScenes } from './flagInfluenceScenes';
import { lateReadingScenes } from './lateReadingScenes';
import { replayCorpus } from './replayCorpus';
import { createRefusedDefaultReplay, failedSolveReplay, protectedExtentReplay, withdrawingGateReplay } from './specialDefaultReplays';
import type { ReplayScene } from './types';

/** @returns Every frozen replay scene with its shape and variant labels. */
export function readReplayCorpusCases(): readonly [string, string, ReplayScene][] {
  const cases: [string, string, ReplayScene][] = [];
  for (const [, shape, leaf, subtree] of replayCorpus.scale) {
    for (const width of [8, 64]) cases.push([shape, 'load ' + width, {
      schema: requireScenario(shape, width).schema, value: {},
      disableAutomaticWrites: shape === 'automatic-off',
    }]);
    cases.push([shape, 'after load', {
      schema: requireScenario(shape, 8).schema, value: {},
      disableAutomaticWrites: shape === 'automatic-off',
      operations: [
        { kind: 'write', path: leaf, value: 2 },
        { kind: 'context', value: { visibleRole: true } },
        { kind: 'reset', path: subtree },
      ],
    }]);
  }
  for (const [shape, scene] of replayCorpus.producer) cases.push([shape, '', scene]);
  for (const [shape, scenes] of replayCorpus.contract)
    scenes.forEach((scene, index) => cases.push([shape, String(index + 1), scene]));
  for (const { name, scene } of replayCorpus.edits) cases.push([name, '', scene]);
  for (const [name, scene] of replayCorpus.reachedView) cases.push([name, '', scene]);
  for (const [name, scene] of Object.entries(replayCorpus.lateStages)) cases.push([name, 'late', scene]);
  for (const [name, scene] of Object.entries(replayCorpus.borrowedFormulas)) cases.push([name, 'scalar formula', scene]);
  for (const { opaque, compound, held } of replayCorpus.compoundFormulas) {
    cases.push(['compound formula', 'opaque ' + opaque, compound]);
    cases.push(['held compound formula', 'opaque ' + opaque, held]);
  }
  cases.push(['compound formula scalar result', '', replayCorpus.compoundScalar]);
  cases.push(['dormant slot alternate returns', '', replayCorpus.dormantBindings]);
  cases.push(['fresh provisional dormant allocation', '', replayCorpus.dormantAllocation]);
  cases.push(['recursive branch over injection layers', '', replayCorpus.recursiveInjectionLayers]);
  for (const [name, scene] of replayCorpus.lineage) cases.push([name, 'lineage', scene]);
  for (const [name, scene] of replayCorpus.outputPaths) cases.push([name, 'trimming', scene]);
  for (const [name, scene] of replayCorpus.outputLayouts) cases.push([name, 'layout transition', scene]);
  for (const [name, scene] of replayCorpus.eligibility) cases.push([name, 'fixed reach', scene]);
  cases.push(
    ['withdrawing gate', '', withdrawingGateReplay],
    ['protected recursive extent', '', protectedExtentReplay],
    ['failed Solve and restore', '', failedSolveReplay],
    ['refused default', '', createRefusedDefaultReplay()],
  );
  const props: Record<string, ReplayScene['schema']> = {
    a: { type: 'string' }, b: { type: 'string', default: 'ON' }, c: { type: 'string', default: 'C0' },
  };
  const allOf = [
    { controls: { active: './b === "ON"' }, properties: { a: { default: 'A1' } } },
    { controls: { active: './a === "A1"' }, properties: { c: { default: 'C1' } } },
  ];
  for (const order of ['abc', 'acb', 'bac', 'bca', 'cab', 'cba'])
    cases.push(['latent bridge', order, { schema: {
      type: 'object', properties: Object.fromEntries([...order].map((key) => [key, props[key]])), allOf,
    }, value: {} }]);
  for (const width of [16, 64]) {
    const names = Array.from({ length: width }, (_, index) => 'v' + index);
    cases.push(['fixed reach beside unrelated gated siblings', String(width), {
      schema: {
        type: 'object',
        properties: {
          leaf: { type: 'number' }, on: { type: 'boolean' }, unrelated: { type: 'number' },
          leafReader: { type: 'number', controls: { active: '../leaf > 0' } },
          contextReader: { type: 'number', controls: { active: '@.show' } },
          ...Object.fromEntries(names.map((name) => [name, { type: 'number', controls: { active: '../on' } }])),
        },
      },
      value: { leaf: 0, on: true, unrelated: 0, leafReader: 7, contextReader: 3,
        ...Object.fromEntries(names.map((name) => [name, 1])) },
      context: { show: false },
      operations: [
        { kind: 'write', path: '/leaf', value: 1 },
        { kind: 'context', value: { show: true } },
        { kind: 'write', path: '/unrelated', value: 1 },
        { kind: 'write', path: '/unrelated', value: 1 },
      ],
    }]);
  }
  for (const [name, scene] of flagInfluenceScenes) cases.push([name, 'flag influence', scene]);
  for (const [name, scene] of lateReadingScenes) cases.push([name, 'late reading', scene]);
  return cases;
}

/**
 * @param shape - Default allocation family present in the replay ledger
 * @param width - Supported width of that family
 * @returns The mounted fixture.
 */
function requireScenario(shape: Parameters<typeof createDefaultScenario>[0], width: number) {
  const fixture = createDefaultScenario(shape, width);
  if (!fixture) throw new Error('Missing default replay fixture: ' + shape);
  return fixture;
}
