import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

import { defaultReadinessCases } from '../fixtures/defaultReadinessCases';
import { step } from '../step';

it.each(defaultReadinessCases.flat())('$title', ({ schema, load, write }) => {
  const source = load ?? {};
  const { root, thrownErrors } = startSceneRun({ schema }, source);
  expect(thrownErrors).toEqual([]);
  const loaded = step(schema, undefined, { kind: 'load', value: source });
  expect(loaded.error).toBeUndefined();
  expect(root.outputValue).toEqual(loaded.readings.get('')?.output);
  if (!write) return;
  const target = root.find(write.path);
  if (!target) throw new Error('Missing write target ' + write.path);
  target.setValue(write.value);
  const result = step(schema, loaded.state, write);
  expect(result.error).toBeUndefined();
  expect(root.outputValue).toEqual(result.readings.get('')?.output);
});
