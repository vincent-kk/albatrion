import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

import { startWaveHistory } from '../../fixtures/startWaveHistory';
import { defaultReadinessCases } from '../fixtures/defaultReadinessCases';
import { step } from '../step';

it.each(defaultReadinessCases.flat())(
  '$title',
  ({ title, schema, load, write, output }) => {
    const source = load ?? {};
    const { root, thrownErrors } = startSceneRun({ schema }, source);
    if (title.startsWith('uses declaration order inside mutual')) {
      // Both defaults appear in one wave and close each other in the next, whichever is declared first.
      expect(String(thrownErrors)).toContain('BUDGET_EXCEEDED');
      return;
    }
    expect(thrownErrors).toEqual([]);
    const waves = startWaveHistory(schema, { kind: 'load', value: source });
    expect(root.outputValue).toEqual(waves.output());
    if (!write) return;
    const target = root.find(write.path);
    if (!target) throw new Error('Missing write target ' + write.path);
    if ('kind' in write) {
      // The wave reference has no reset of a subtree.
      target.resetSubtree();
      expect(root.outputValue).toEqual(output);
      return;
    }
    target.setValue(write.value);
    waves.submit(write);
    expect(root.outputValue).toEqual(waves.output());
  },
);

it('fills the rejected value when the narrowing remains selected', () => {
  const schema = {
    type: 'object',
    properties: { p: { type: ['string', 'number'], default: 42 } },
    allOf: [
      { controls: { active: 'true' }, properties: { p: { type: 'number' } } },
    ],
  } as const;
  const source = { p: 'hello' };
  const { root, thrownErrors } = startSceneRun({ schema }, source);
  const reference = step(schema, undefined, { kind: 'load', value: source });
  expect(thrownErrors).toEqual([]);
  expect(reference.error).toBeUndefined();
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(root.outputValue).toEqual({ p: 42 });
});
