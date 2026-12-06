import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { replayCorpus } from './fixtures/defaultReplay/replayCorpus';

/** The relation whose candidate takes the predecessor's pages; without them nothing is borrowed. */
const relation = 'core/engine/settle/solve/utils/graph/settleEquations.ts';
const predecessorPages = '  const beforePages = beforeFields instanceof CheckpointReadings';

/**
 * For each step and each node ever created, whether the node hands out the same ids object as at its previous step.
 * @param selectedIds - The handed-out ids identity channel: per step, one number per node, or undefined
 * @returns Per step, per node, `same`, `new` or `absent`
 */
function readIdsContinuity(selectedIds: readonly (readonly (number | undefined)[])[]): string[][] {
  const last: (number | undefined)[] = [];
  return selectedIds.map((row) => row.map((number, node) => {
    const before = last[node];
    last[node] = number;
    return number === undefined ? 'absent' : number === before ? 'same' : 'new';
  }));
}

let builds: Promise<Awaited<ReturnType<typeof buildDefaultReplay>>[]> | undefined;

/**
 * Rule B1's copy of `node.__selectedDeclarationIds__` is kept while its content is equal, so whether a node hands out
 * a new ids object is a function of content, not of whether the engine borrowed or rebuilt the reading inside. The
 * oracle for this one property is the tip with borrowing off (design section 1): its candidate never receives the
 * predecessor's pages.
 */
it.each(replayCorpus.reachedView)('hands out the selected ids as the tip with borrowing off does in %s', async (name, scene) => {
  const [borrowing, unborrowed] = await (builds ??= Promise.all([
    buildDefaultReplay('current'),
    buildDefaultReplay('current', { capture: {}, changesEngine: true, transform(code, path) {
      if (path !== relation) return code;
      if (code.split(predecessorPages).length !== 2) throw new Error('Missing predecessor pages anchor');
      return code.replace(predecessorPages, '  const beforePages = undefined && beforeFields instanceof CheckpointReadings');
    } }),
  ]));
  const actual = borrowing(scene);
  const oracle = unborrowed(scene);
  expect(actual.outputs, `${name} · outputs`).toStrictEqual(oracle.outputs);
  expect(readIdsContinuity(actual.handedOut.selectedIds), `${name} · ids continuity`).toStrictEqual(readIdsContinuity(oracle.handedOut.selectedIds));
}, 60_000);
