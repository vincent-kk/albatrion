import { expect, it } from 'vitest';

import { buildReachedViewTrial } from './fixtures/reached-view/buildReachedViewTrial';
import { scaleWidths } from './fixtures/scaleWidths';

const widths = scaleWidths;

/**
 * Borrowed flag occurrences re-invoked per operation stay bounded by the flags whose reads a recorded extent reaches
 * (design-s7-u4-flag-changes-final.md, Decision 5): a change re-invokes no flag that reads elsewhere.
 */
it('re-invokes only the flags a source edit extent reaches', async () => {
  const run = await buildReachedViewTrial();
  const measure = (scenario: Parameters<typeof run>[1]) => widths.map((width) => run(width, scenario).flagOccurrencesReinvoked);
  const extra = measure('flag-extra-update');
  expect(extra, 'update of an extra beside n unrelated flags: constant').toStrictEqual(widths.map(() => extra[0]));
  // A merge write's provenance contributes nothing; its source edits carry the extents.
  const merge = measure('flag-merge-root');
  console.info('FLAG_MERGE_ROOT', JSON.stringify(merge));
  expect(merge, 'merge of one declared root property beside n unrelated flags: constant').toStrictEqual(widths.map(() => merge[0]));
  const push = measure('flag-push-items');
  expect(push, 'push on n items with item-local flags: constant').toStrictEqual(widths.map(() => push[0]));
  for (const count of measure('flag-front-remove'))
    expect(count, 'front remove before n extras: at most the four readers of the shifted items').toBeLessThanOrEqual(4);
}, 470_000);
