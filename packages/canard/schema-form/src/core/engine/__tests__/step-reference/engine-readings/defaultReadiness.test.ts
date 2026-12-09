import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

import { defaultReadinessCases } from '../fixtures/defaultReadinessCases';
import { step } from '../step';

it.each(defaultReadinessCases.flat())(
  '$title',
  ({ schema, load, write, output }) => {
    const source = load ?? {};
    const { root, thrownErrors } = startSceneRun({ schema }, source);
    expect(thrownErrors).toEqual([]);
    const loaded = step(schema, undefined, { kind: 'load', value: source });
    expect(loaded.error).toBeUndefined();
    expect(root.outputValue).toEqual(loaded.readings.get('')?.output);
    if (!write) {
      expect(root.outputValue).toEqual(output);
      return;
    }
    const target = root.find(write.path);
    if (!target) throw new Error('Missing write target ' + write.path);
    if ('kind' in write) target.resetSubtree();
    else target.setValue(write.value);
    const result = step(schema, loaded.state, write);
    expect(result.error).toBeUndefined();
    expect(root.outputValue).toEqual(result.readings.get('')?.output);
    expect(root.outputValue).toEqual(output);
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
