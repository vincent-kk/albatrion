import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

import { transientAlternatives } from '../fixtures/transientAlternatives';

it.each(transientAlternatives)(
  'retains the reaction write after $name',
  ({ schema, container, initial, intermediate }) => {
    const { root, reports, thrownErrors } = startSceneRun({ schema }, initial);
    const numeric = root.find('/numeric');
    const phase = root.find('/phase');
    if (!numeric || !phase) throw new Error('Expected both reaction controls');

    numeric.setValue(false);
    phase.setValue(1);
    expect(root.outputValue).toEqual(intermediate);
    numeric.setValue(true);

    expect(thrownErrors).toEqual([]);
    expect(reports).toEqual([]);
    expect(root.find(container)?.outputValue).toEqual([7]);
    expect(root.find(container + '/0')?.source).toBe(7);
  },
);
