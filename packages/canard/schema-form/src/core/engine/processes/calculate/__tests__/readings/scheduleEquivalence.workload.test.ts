// sort-imports-ignore
import './fixtures/generalSchedule/installScheduleObserver';

import { expect, it } from 'vitest';

import { generateCorpus } from '../../../../__tests__/differential-probe/corpus/generateCorpus';
import { createDiscoveryRing } from './fixtures/generalSchedule/createDiscoveryRing';
import { gateCallForms } from './fixtures/generalSchedule/gateCallForms';
import { heldLoopDiscovery } from './fixtures/generalSchedule/heldLoopDiscovery';
import { replaySchedule } from './fixtures/generalSchedule/replaySchedule';
import { readSemanticTrace } from './fixtures/generalSchedule/readSemanticTrace';
import { shapeCoverage } from './fixtures/generalSchedule/shapeCoverage';
import { scheduleObservation } from './fixtures/generalSchedule/scheduleObservation';
import { mutuallyGating } from './fixtures/scheduleEquivalence.setup';

it.each([false, true])('matches the frozen schedule at every discovered layout and commit in reverse order %s', (reverse) => {
  const forms = [
    ...generateCorpus(true),
    mutuallyGating,
    createDiscoveryRing(20),
    createDiscoveryRing(33),
    heldLoopDiscovery,
  ];
  const corpus = [
    ...forms.map((form) => ({ classes: ['existing corpus'], form })),
    ...shapeCoverage,
    ...gateCallForms.map((form) => ({ classes: ['gate call evidence'], form })),
  ];
  const workByClass = new Map<
    string,
    { substituted: number; restarted: number; sourceBindings: number; relations: number; maxProjectedNodes: number }
  >();
  let solves = 0;
  let layouts = 0;
  for (const { classes, form } of corpus) {
    const withValidator = !('withoutValidator' in form && form.withoutValidator);
    const general = replaySchedule(form, 'frozen', reverse, withValidator);
    const oracle = replaySchedule(form, 'oracle', reverse, withValidator);
    const cold = replaySchedule(form, 'cold', reverse, withValidator);
    const full = replaySchedule(form, 'full', reverse, withValidator);
    const current = replaySchedule(form, 'retained', reverse, withValidator);
    expect(readSemanticTrace(current), form.name).toEqual(readSemanticTrace(general));
    expect(readSemanticTrace(cold), form.name + ' without a checkpoint').toEqual(readSemanticTrace(general));
    expect(readSemanticTrace(full), form.name + ' with full marking').toEqual(readSemanticTrace(general));
    expect(full.calls, form.name + ' all-marked calls').toEqual(oracle.calls);
    expect(current.calls, form.name + ' actual calls').toEqual(oracle.calls);
    solves += current.solves;
    layouts += current.layouts.length;
    const work = scheduleObservation.work;
    for (const shape of classes) {
      const total = workByClass.get(shape) ?? {
        substituted: 0,
        restarted: 0,
        sourceBindings: 0,
        relations: 0,
        maxProjectedNodes: 0,
      };
      total.substituted += work.substituted + work.omitted;
      total.restarted += work.restarted;
      total.sourceBindings += work.sourceBindingsSubstituted;
      total.relations += work.relationsSubstituted;
      total.maxProjectedNodes = Math.max(total.maxProjectedNodes, work.maxProjectedNodes);
      workByClass.set(shape, total);
    }
  }
  expect(solves).toBeGreaterThan(corpus.length);
  expect(layouts).toBeGreaterThan(solves);
  for (const [shape, work] of workByClass) {
    expect(work.sourceBindings, shape).toBeGreaterThan(0);
    expect(work.relations, shape).toBeGreaterThan(0);
    expect(work.substituted, shape).toBeGreaterThan(0);
  }
  console.info('Schedule corpus:', corpus.length, 'forms,', solves, 'Solves,', layouts, 'layouts');
  console.info('Schedule work by shape:', JSON.stringify([...workByClass]));
});
