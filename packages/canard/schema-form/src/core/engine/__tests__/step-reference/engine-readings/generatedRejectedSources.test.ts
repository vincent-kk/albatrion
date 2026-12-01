import { expect, it } from 'vitest';

import { spySettlement } from '../../differential-probe/engine/spySettlement';
import { runForm } from '../../differential-probe/runForm';
import { generateRejectedSourceForm } from '../fixtures/generateRejectedSourceForm';

it.each([0, 1, 2, 3])('matches rejected sources for seed %i', (seed) => {
  const form = generateRejectedSourceForm(seed);
  const spies = spySettlement();
  try {
    const result = runForm({ ...form, name: `Rejected sources ${seed}` }, spies);
    expect(result.outside).toBeUndefined();
    expect(result.operations).toBe(form.operations.length + 1);
    expect(
      result.differences,
      JSON.stringify(result.differences.slice(0, 3)),
    ).toEqual([]);
  } finally {
    spies.restore();
  }
});
