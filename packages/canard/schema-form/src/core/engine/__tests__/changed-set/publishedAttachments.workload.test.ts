// Every published reading that has attachments has them in its held result (`readFieldResult`), so the keep
// decision of the next Solve never reads a missing entry as "no attachments". On corpus K and the
// scene Y scenes, after every Solve, for each live reading of the view: when the reading lists inject
// declarations or the view holds a reset of its lifetime, its entry exists; the entry's injects are
// the declarations the reading's getter lists; and the entry's injects and resets are the very
// entries the view publishes for that lifetime, in order.
import { expect, it, vi } from 'vitest';

import { readFieldResult } from '../../settle/solve/utils/view/fieldResults';
import type { SolvedView } from '../../settle/types/solvedState';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { runScene } from './fixtures/corpus/runScene';
import { createKeptReadingScenes } from './fixtures/terminal/createKeptReadingScenes';

/** Every view a Solve published, in order. */
const views = vi.hoisted((): SolvedView[] => []);

vi.mock(
  '../../settle/solve/utils/view/collectSolvedView',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../settle/solve/utils/view/collectSolvedView')
      >();
    const collectSolvedView: typeof actual.collectSolvedView = (input, solution) => {
      const result = actual.collectSolvedView(input, solution);
      views.push(result.view);
      return result;
    };
    return { ...actual, collectSolvedView };
  },
);

/**
 * Whether two lists hold the same entries by identity, in order.
 * @param left - First list
 * @param right - Second list
 */
const sameEntries = (left: readonly unknown[], right: readonly unknown[]) =>
  left.length === right.length && left.every((entry, index) => entry === right[index]);

it('every published reading with attachments has its entry, equal to what the view and the getter publish', async () => {
  const violations: string[] = [];
  let readings = 0;
  let attached = 0;
  let keptAttached = 0;
  for (const scene of [...createCorpus(), ...createKeptReadingScenes()]) {
    views.length = 0;
    await runScene(scene, () => undefined);
    let previous: ReadonlySet<unknown> = new Set();
    for (const view of views) {
      const { injects, resetInteraction } = view;
      for (const reading of view.fields.values()) {
        readings++;
        const where = `${scene.name} ${reading.context.dataPath || '/'}`;
        const entry = readFieldResult(view.fields, reading.instance)?.attachments;
        const declarations = reading.injectDeclarations;
        const ownInjects = injects.filter(({ rule }) => rule.instance === reading.instance);
        const ownResets = resetInteraction.filter(({ rule }) => rule.instance === reading.instance);
        if (declarations.length > 0 || ownResets.length > 0) {
          attached++;
          if (previous.has(reading)) keptAttached++;
          if (!entry) violations.push(`${where}: attachments without an entry`);
        }
        const entryInjects = entry?.injects ?? [];
        if (!sameEntries(entryInjects.map(({ rule }) => rule.declaration), declarations))
          violations.push(`${where}: entry injects differ from the getter`);
        if (!sameEntries(entryInjects, ownInjects))
          violations.push(`${where}: entry injects differ from the view`);
        if (!sameEntries(entry?.resets ?? [], ownResets))
          violations.push(`${where}: entry resets differ from the view`);
      }
      previous = new Set(view.fields.values());
    }
  }
  expect({ readings, attached, keptAttached, violations }).toEqual({
    readings: 10_691,
    attached: 55,
    keptAttached: 32,
    violations: [],
  });
});
