import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

import { transientAlternatives } from '../../../../../__tests__/step-reference/fixtures/transientAlternatives';
import { step } from '../../../../../__tests__/step-reference/step';

it('publishes the selected container without reporting its retained other-kind input as a misfit', () => {
  const form = transientAlternatives.find(
    ({ container }) => container === '/value',
  );
  if (!form) throw Error('Expected the mixed container witness');
  const { schema, initial } = form;
  const { root, reports, thrownErrors } = startSceneRun({ schema }, initial);
  let reference = step(schema, undefined, { kind: 'load', value: initial });
  expect(root.outputValue).toEqual(reference.readings.get('')?.output);
  expect(reports).toEqual(reference.failures ?? []);

  for (const [path, value] of [
    ['/numeric', false],
    ['/phase', 1],
    ['/numeric', true],
  ] as const) {
    root.find(path)!.setValue(value);
    reference = step(schema, reference.state, { path, value });
    expect(root.outputValue).toEqual(reference.readings.get('')?.output);
    expect(reports).toEqual(reference.failures ?? []);
  }
  expect(thrownErrors).toEqual([]);
});
