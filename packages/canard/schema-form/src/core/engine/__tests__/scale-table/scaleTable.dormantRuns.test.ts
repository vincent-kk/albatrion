import { expect, it } from 'vitest';

import './fixtures/counts/countPublicationWork';
import { measureScenario } from './fixtures/measureScenario';
import { requireNode } from './fixtures/scenarios/requireNode';
import type { Scenario } from './fixtures/scenarios/types';
import type { AuthoredSchema } from '../../types/jsonSchema';

/**
 * Reverse of the `inactive-records` reached-view fixture: the gated records start live and
 * the measured write closes their gate, so `/rows`, its records and their two scalars turn
 * dormant at once and are asked for membership with no append in between.
 * @param width - Number of installed records
 * @returns One write of `on` turning `3 * width + 1` live fields dormant
 */
function createRecordsTurningDormant(width: number): Scenario {
  const rows: AuthoredSchema = {
    type: 'object',
    controls: { active: '../on === true' },
    properties: Object.fromEntries(Array.from({ length: width }, (_, ordinal) => ['r' + ordinal, {
      type: 'object',
      properties: { value: { type: 'number' }, kept: { type: 'string' } },
    } satisfies AuthoredSchema])),
  };
  return {
    description: 'n gated records with two scalars each turn dormant together when one root flag closes their gate.',
    schema: { type: 'object', properties: { on: { type: 'boolean' }, s: { type: 'string' }, rows } },
    initialValue: {
      on: true,
      s: 's',
      rows: Object.fromEntries(Array.from({ length: width }, (_, ordinal) =>
        ['r' + ordinal, { value: 1, kept: 'k' + ordinal }])),
    },
    prepare(root) {
      const on = requireNode(root, '/on');
      return () => on.setValue(false);
    },
  };
}

it('resolves the draft ranks of a run of fields turning dormant without a walk per field', () => {
  // No lifetime is born; the dormant run is entered once off the cursor and then followed by
  // the look-ahead, and the traversal may leave predecessor order once more after it.
  const born = 0;
  const leftOrder = 2;
  for (const size of [64, 256]) {
    const counts = measureScenario(createRecordsTurningDormant(size));
    if (counts === 'over the time cap') throw new Error(counts);
    expect(counts.draftRankWalks, `size ${size}`).toBeLessThanOrEqual(born + leftOrder);
  }
});
